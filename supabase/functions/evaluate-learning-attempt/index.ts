import { createClient } from 'npm:@supabase/supabase-js@2';
import { evaluateLearningResponse } from '../../../src/features/learning/learningResponseEvaluator.ts';
import { updateSkillMastery } from './masteryEvidence.ts';

const cors = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type'};
const respond=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
const supportedTypes = new Set(['numeric', 'fraction', 'multiple_choice', 'coordinate', 'linear_equation_solution', 'algebraic_expression', 'factorised_expression']);
function inferQuestionType(answerConfig: unknown): string {
 const config = answerConfig && typeof answerConfig === 'object' && !Array.isArray(answerConfig) ? answerConfig as Record<string, unknown> : {};
 if (typeof config.type === 'string' && supportedTypes.has(config.type)) return config.type;
 if (typeof config.correct_option === 'string') return 'multiple_choice';
 const candidates = Array.isArray(config.accepted) ? config.accepted : Array.isArray(config.accepted_answers) ? config.accepted_answers : config.expected === undefined ? [] : [config.expected];
 const sample = String(candidates[0] ?? '').replace(/\s/g, '');
 if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(sample)) return 'numeric';
 if (/^[+-]?\d+\/[+-]?\d+$/.test(sample)) return 'fraction';
 if (/^\(?[+-]?\d+(?:\.\d+)?[,;][+-]?\d+(?:\.\d+)?\)?$/.test(sample)) return 'coordinate';
 if (/^[A-Za-z]=[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(sample)) return 'linear_equation_solution';
 if (/\([^()]*(?:\+|-)\d+[^()]*\).*\([^()]*(?:\+|-)\d+[^()]*\)/.test(sample)) return 'factorised_expression';
 if (/[A-Za-z]/.test(sample)) return 'algebraic_expression';
 return 'unsupported';
}
Deno.serve(async(request)=>{if(request.method==='OPTIONS')return new Response('ok',{headers:cors});const bearer=request.headers.get('authorization'),url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!bearer||!url||!anon||!service)return respond({error:'unauthorized'},401);const caller=createClient(url,anon,{global:{headers:{Authorization:bearer}},auth:{persistSession:false}});const {data:auth}=await caller.auth.getUser();if(!auth.user)return respond({error:'unauthorized'},401);const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}}),body=await request.json();
 if(body.p_complete_retention===true){const {data:outcome,error}=await caller.rpc('complete_my_learning_retention_check',{p_retention_check_id:body.p_retention_check_id,p_activity_code:body.p_activity_code});if(error)return respond({error:error.message},400);const {data:check, error:checkError}=await admin.from('learning_retention_checks')
    .select('student_id,skill_id').eq('id',body.p_retention_check_id).single();
  if (checkError || !check) return respond({error:'retention_evidence_unavailable'},500);
  try {
    await updateSkillMastery(admin, check.student_id, [check.skill_id]);
  } catch (error) {
    console.error('Retention mastery update failed', error);
    return respond({error:'mastery_update_unavailable'},500);
  }
  return respond({retention_outcome:outcome});}
 const practice = typeof body.p_practice_session_id === 'string';
 let attemptId:string;
 if(body.p_review_id){const {data,error}=await caller.rpc('review_learning_attempt',body);if(error)return respond({error:error.message},400);attemptId=data;}
 else {
  const rpc = practice ? 'submit_my_independent_practice_attempt'
    : typeof body.p_retention_check_id === 'string' ? 'submit_my_retention_attempt'
    : body.p_activity_code ? 'submit_my_activity_attempt' : 'submit_my_learning_attempt';
  const { data, error } = await caller.rpc(rpc, body);
  if (error) return respond({ error: error.message }, 400);
  attemptId = data?.[0]?.attempt_id;
 }
 const {data:attempt,error:attemptError}=await admin.from('learning_attempts').select('id,student_id,response,status,question_versions!inner(id,answer_config,marks)').eq('id',attemptId).single();if(attemptError||!attempt)return respond({error:'evaluation_unavailable'},500);
 let evaluationPayload: { status: string; marksAwarded: number | null; marksAvailable: number; misconceptionMatches: unknown[]; explanationCode: string; distractorExplanation: string | null } | null = null;
 if(!body.p_review_id&&attempt.status==='submitted'){const q=attempt.question_versions as any;const result=evaluateLearningResponse({questionVersionId:q.id,questionType:inferQuestionType(q.answer_config),answerConfig:q.answer_config,learnerResponse:attempt.response,marksAvailable:q.marks});const config=q.answer_config&&typeof q.answer_config==='object'?q.answer_config as Record<string,unknown>:{};const explanations=config.distractor_explanations&&typeof config.distractor_explanations==='object'&&!Array.isArray(config.distractor_explanations)?config.distractor_explanations as Record<string,unknown>:{};const selectedKey=typeof result.normalizedResponse==='string'?result.normalizedResponse.toUpperCase():'';const distractorExplanation=result.status==='incorrect'&&typeof explanations[selectedKey]==='string'?explanations[selectedKey] as string:null;evaluationPayload={status:result.status,marksAwarded:result.marksAwarded,marksAvailable:result.marksAvailable,misconceptionMatches:result.misconceptionMatches,explanationCode:result.explanationCode,distractorExplanation};if(result.status==='needs_review'){const {error}=await admin.rpc('queue_learning_attempt_review',{p_learning_attempt_id:attempt.id,p_explanation_code:result.explanationCode});if(error)return respond({error:'review_queue_unavailable'},500);}else{const {error}=await admin.rpc('apply_automatic_learning_evaluation',{p_learning_attempt_id:attempt.id,p_is_correct:result.status==='correct',p_marks_awarded:result.marksAwarded,p_misconception_codes:result.misconceptionMatches.map((m)=>m.code)});if(error)return respond({error:'evaluation_unavailable'},500);}}
 const {data:final, error:finalError}=await admin.from('learning_attempts').select('status,source_submission_id').eq('id',attemptId).single();
 if (finalError || !final) return respond({error:'evaluation_unavailable'},500);
 if (final.status === 'evaluated' && final.source_submission_id === null) {
   try {
     const {data:skills, error:skillsError} = await admin.from('learning_attempt_skill_evidence')
       .select('skill_id').eq('learning_attempt_id',attemptId).eq('is_target_skill',true);
     if (skillsError) throw skillsError;
     await updateSkillMastery(admin, attempt.student_id, (skills ?? []).map(({ skill_id }) => skill_id));
   } catch (error) {
     console.error('Attempt mastery update failed', error);
     return respond({error:'mastery_update_unavailable'},500);
   }
 }
 return respond({attempt_id:attemptId,attempt_status:final.status,evaluation:evaluationPayload});
});
