export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      activity_skill_targets: {
        Row: {
          activity_id: string
          cognitive_level: string | null
          evidence_weight: number
          skill_id: string
          target_role: string
        }
        Insert: {
          activity_id: string
          cognitive_level?: string | null
          evidence_weight?: number
          skill_id: string
          target_role?: string
        }
        Update: {
          activity_id?: string
          cognitive_level?: string | null
          evidence_weight?: number
          skill_id?: string
          target_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_skill_targets_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "learning_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_skill_targets_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      adjustments: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string
          id: string
          pay_period_id: string
          reason: string
          related_session_id: string | null
          status: Database["public"]["Enums"]["adjustment_status"]
          tutor_id: string
          type: Database["public"]["Enums"]["adjustment_type"]
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by: string
          id?: string
          pay_period_id: string
          reason: string
          related_session_id?: string | null
          status?: Database["public"]["Enums"]["adjustment_status"]
          tutor_id: string
          type: Database["public"]["Enums"]["adjustment_type"]
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string
          id?: string
          pay_period_id?: string
          reason?: string
          related_session_id?: string | null
          status?: Database["public"]["Enums"]["adjustment_status"]
          tutor_id?: string
          type?: Database["public"]["Enums"]["adjustment_type"]
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "adjustments_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjustments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjustments_pay_period_id_fkey"
            columns: ["pay_period_id"]
            isOneToOne: false
            referencedRelation: "pay_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjustments_related_session_id_fkey"
            columns: ["related_session_id"]
            isOneToOne: false
            referencedRelation: "invoice_billable_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjustments_related_session_id_fkey"
            columns: ["related_session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjustments_related_session_id_fkey"
            columns: ["related_session_id"]
            isOneToOne: false
            referencedRelation: "tutoring_calendar_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjustments_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "adjustments_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjustments_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_class_targets: {
        Row: {
          assignment_id: string
          class_id: string
          created_at: string
        }
        Insert: {
          assignment_id: string
          class_id: string
          created_at?: string
        }
        Update: {
          assignment_id?: string
          class_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_class_targets_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_class_targets_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_marking_reviews: {
        Row: {
          action: string
          actor_profile_id: string
          created_at: string
          feedback: string | null
          max_total: number | null
          original_ai: Json | null
          percentage: number | null
          raw_total: number | null
          reason: string | null
          scores: Json | null
          submission_id: string
          submission_revision: number
        }
        Insert: {
          action: string
          actor_profile_id: string
          created_at?: string
          feedback?: string | null
          max_total?: number | null
          original_ai?: Json | null
          percentage?: number | null
          raw_total?: number | null
          reason?: string | null
          scores?: Json | null
          submission_id: string
          submission_revision: number
        }
        Update: {
          action?: string
          actor_profile_id?: string
          created_at?: string
          feedback?: string | null
          max_total?: number | null
          original_ai?: Json | null
          percentage?: number | null
          raw_total?: number | null
          reason?: string | null
          scores?: Json | null
          submission_id?: string
          submission_revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "assignment_marking_reviews_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "assignment_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_student_targets: {
        Row: {
          assignment_id: string
          created_at: string
          student_id: string
        }
        Insert: {
          assignment_id: string
          created_at?: string
          student_id: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_student_targets_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_student_targets_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "assignment_student_targets_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "assignment_student_targets_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_submission_attempts: {
        Row: {
          additional_files: Json
          assignment_id: string
          committed_at: string | null
          content_sha256: string | null
          created_at: string
          id: string
          mime_type: string | null
          original_filename: string | null
          size_bytes: number | null
          storage_key: string | null
          student_id: string
          text_answer_sha256: string | null
        }
        Insert: {
          additional_files?: Json
          assignment_id: string
          committed_at?: string | null
          content_sha256?: string | null
          created_at?: string
          id: string
          mime_type?: string | null
          original_filename?: string | null
          size_bytes?: number | null
          storage_key?: string | null
          student_id: string
          text_answer_sha256?: string | null
        }
        Update: {
          additional_files?: Json
          assignment_id?: string
          committed_at?: string | null
          content_sha256?: string | null
          created_at?: string
          id?: string
          mime_type?: string | null
          original_filename?: string | null
          size_bytes?: number | null
          storage_key?: string | null
          student_id?: string
          text_answer_sha256?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_submission_attempts_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_submission_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "assignment_submission_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "assignment_submission_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_submissions: {
        Row: {
          additional_files: Json
          ai_assignment_snapshot_json: Json
          ai_confidence: number | null
          ai_feedback: string | null
          ai_graded_at: string | null
          ai_grading_status: string
          ai_job_attempts: number
          ai_job_available_at: string
          ai_job_claim_token: string | null
          ai_job_claimed_at: string | null
          ai_job_last_error: string | null
          ai_job_lease_expires_at: string | null
          ai_marks_awarded: number | null
          ai_math_result_json: Json | null
          ai_rubric_scores_json: Json
          assignment_id: string
          content_sha256: string | null
          feedback: string | null
          feedback_released: boolean
          file_url: string | null
          id: string
          is_late: boolean | null
          is_latest: boolean
          marks_awarded: number | null
          marks_released: boolean
          mime_type: string | null
          original_filename: string | null
          released_at: string | null
          revision: number
          rubric_scores_json: Json
          size_bytes: number | null
          status: Database["public"]["Enums"]["submission_status"]
          storage_key: string | null
          student_id: string
          submitted_at: string
          text_answer: string | null
          text_answer_sha256: string | null
          version_number: number
        }
        Insert: {
          additional_files?: Json
          ai_assignment_snapshot_json?: Json
          ai_confidence?: number | null
          ai_feedback?: string | null
          ai_graded_at?: string | null
          ai_grading_status?: string
          ai_job_attempts?: number
          ai_job_available_at?: string
          ai_job_claim_token?: string | null
          ai_job_claimed_at?: string | null
          ai_job_last_error?: string | null
          ai_job_lease_expires_at?: string | null
          ai_marks_awarded?: number | null
          ai_math_result_json?: Json | null
          ai_rubric_scores_json?: Json
          assignment_id: string
          content_sha256?: string | null
          feedback?: string | null
          feedback_released?: boolean
          file_url?: string | null
          id?: string
          is_late?: boolean | null
          is_latest?: boolean
          marks_awarded?: number | null
          marks_released?: boolean
          mime_type?: string | null
          original_filename?: string | null
          released_at?: string | null
          revision?: number
          rubric_scores_json?: Json
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["submission_status"]
          storage_key?: string | null
          student_id: string
          submitted_at?: string
          text_answer?: string | null
          text_answer_sha256?: string | null
          version_number?: number
        }
        Update: {
          additional_files?: Json
          ai_assignment_snapshot_json?: Json
          ai_confidence?: number | null
          ai_feedback?: string | null
          ai_graded_at?: string | null
          ai_grading_status?: string
          ai_job_attempts?: number
          ai_job_available_at?: string
          ai_job_claim_token?: string | null
          ai_job_claimed_at?: string | null
          ai_job_last_error?: string | null
          ai_job_lease_expires_at?: string | null
          ai_marks_awarded?: number | null
          ai_math_result_json?: Json | null
          ai_rubric_scores_json?: Json
          assignment_id?: string
          content_sha256?: string | null
          feedback?: string | null
          feedback_released?: boolean
          file_url?: string | null
          id?: string
          is_late?: boolean | null
          is_latest?: boolean
          marks_awarded?: number | null
          marks_released?: boolean
          mime_type?: string | null
          original_filename?: string | null
          released_at?: string | null
          revision?: number
          rubric_scores_json?: Json
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["submission_status"]
          storage_key?: string | null
          student_id?: string
          submitted_at?: string
          text_answer?: string | null
          text_answer_sha256?: string | null
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "assignment_submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "assignment_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "assignment_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          allow_late_submissions: boolean
          allow_resubmissions: boolean
          attachment_url: string | null
          available_from: string | null
          client_request_id: string | null
          create_request_fingerprint: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          grade: string | null
          id: string
          memo_url: string | null
          organization_id: string
          revision: number
          rubric_json: Json
          status: Database["public"]["Enums"]["assignment_status"]
          subject_id: string | null
          targeted_distribution: boolean
          title: string
          total_marks: number | null
          work_type: string
        }
        Insert: {
          allow_late_submissions?: boolean
          allow_resubmissions?: boolean
          attachment_url?: string | null
          available_from?: string | null
          client_request_id?: string | null
          create_request_fingerprint?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          grade?: string | null
          id?: string
          memo_url?: string | null
          organization_id: string
          revision?: number
          rubric_json?: Json
          status?: Database["public"]["Enums"]["assignment_status"]
          subject_id?: string | null
          targeted_distribution?: boolean
          title: string
          total_marks?: number | null
          work_type?: string
        }
        Update: {
          allow_late_submissions?: boolean
          allow_resubmissions?: boolean
          attachment_url?: string | null
          available_from?: string | null
          client_request_id?: string | null
          create_request_fingerprint?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          grade?: string | null
          id?: string
          memo_url?: string | null
          organization_id?: string
          revision?: number
          rubric_json?: Json
          status?: Database["public"]["Enums"]["assignment_status"]
          subject_id?: string | null
          targeted_distribution?: boolean
          title?: string
          total_marks?: number | null
          work_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_role: Database["public"]["Enums"]["user_role"] | null
          actor_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: Json
        }
        Insert: {
          action: string
          actor_role?: Database["public"]["Enums"]["user_role"] | null
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: Json
        }
        Update: {
          action?: string
          actor_role?: Database["public"]["Enums"]["user_role"] | null
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: Json
        }
        Relationships: []
      }
      baseline_assessments: {
        Row: {
          cognitive_breakdown_json: Json
          completed_at: string
          created_at: string
          created_by: string | null
          grade: string | null
          id: string
          level_band: string | null
          organization_id: string
          percentage: number
          recommended_next_steps_json: Json
          score: number
          source_type: Database["public"]["Enums"]["baseline_source_type"]
          student_id: string
          subject: string
          topic_breakdown_json: Json
          total: number
        }
        Insert: {
          cognitive_breakdown_json?: Json
          completed_at: string
          created_at?: string
          created_by?: string | null
          grade?: string | null
          id?: string
          level_band?: string | null
          organization_id: string
          percentage: number
          recommended_next_steps_json?: Json
          score: number
          source_type?: Database["public"]["Enums"]["baseline_source_type"]
          student_id: string
          subject: string
          topic_breakdown_json?: Json
          total: number
        }
        Update: {
          cognitive_breakdown_json?: Json
          completed_at?: string
          created_at?: string
          created_by?: string | null
          grade?: string | null
          id?: string
          level_band?: string | null
          organization_id?: string
          percentage?: number
          recommended_next_steps_json?: Json
          score?: number
          source_type?: Database["public"]["Enums"]["baseline_source_type"]
          student_id?: string
          subject?: string
          topic_breakdown_json?: Json
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "baseline_assessments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "baseline_assessments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "baseline_assessments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "baseline_assessments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "baseline_assessments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      career_progress_snapshots: {
        Row: {
          alignment_score: number
          created_at: string
          goal_id: string
          id: string
          metrics_json: Json
          organization_id: string
          reasons_json: Json
          student_id: string
        }
        Insert: {
          alignment_score: number
          created_at?: string
          goal_id: string
          id?: string
          metrics_json?: Json
          organization_id: string
          reasons_json?: Json
          student_id: string
        }
        Update: {
          alignment_score?: number
          created_at?: string
          goal_id?: string
          id?: string
          metrics_json?: Json
          organization_id?: string
          reasons_json?: Json
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "career_progress_snapshots_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "career_progress_snapshots_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "career_progress_snapshots_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "career_progress_snapshots_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      class_enrollments: {
        Row: {
          class_id: string
          created_at: string
          id: string
          status: Database["public"]["Enums"]["record_status"]
          student_id: string
        }
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          status?: Database["public"]["Enums"]["record_status"]
          student_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          status?: Database["public"]["Enums"]["record_status"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_enrollments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "class_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "class_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      class_group_prices: {
        Row: {
          class_id: string
          created_at: string
          effective_on: string
          flat_fee: number | null
          id: string
          student_id: string | null
        }
        Insert: {
          class_id: string
          created_at?: string
          effective_on: string
          flat_fee?: number | null
          id?: string
          student_id?: string | null
        }
        Update: {
          class_id?: string
          created_at?: string
          effective_on?: string
          flat_fee?: number | null
          id?: string
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "class_group_prices_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_group_prices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "class_group_prices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "class_group_prices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          created_at: string
          day_of_week: string | null
          end_time: string | null
          grade: string | null
          id: string
          location: string | null
          name: string
          ngo_partner_id: string | null
          organization_id: string
          start_time: string | null
          status: Database["public"]["Enums"]["record_status"]
          subject_id: string | null
          tutor_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          day_of_week?: string | null
          end_time?: string | null
          grade?: string | null
          id?: string
          location?: string | null
          name?: string
          ngo_partner_id?: string | null
          organization_id: string
          start_time?: string | null
          status?: Database["public"]["Enums"]["record_status"]
          subject_id?: string | null
          tutor_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_of_week?: string | null
          end_time?: string | null
          grade?: string | null
          id?: string
          location?: string | null
          name?: string
          ngo_partner_id?: string | null
          organization_id?: string
          start_time?: string | null
          status?: Database["public"]["Enums"]["record_status"]
          subject_id?: string | null
          tutor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_ngo_partner_id_fkey"
            columns: ["ngo_partner_id"]
            isOneToOne: false
            referencedRelation: "ngo_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "classes_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_automation_rules: {
        Row: {
          category: string
          channel_strategy: string
          cooldown_hours: number
          description: string
          enabled: boolean
          governance_policy_approved: boolean
          lead_hours: number | null
          max_reminders_per_entity: number | null
          message_class: string
          name: string
          requires_human_approval: boolean
          rule_key: string
          send_window_end_hour: number
          send_window_start_hour: number
          timezone: string
          updated_at: string
          updated_by: string | null
          window_tolerance_hours: number | null
        }
        Insert: {
          category: string
          channel_strategy?: string
          cooldown_hours?: number
          description: string
          enabled?: boolean
          governance_policy_approved?: boolean
          lead_hours?: number | null
          max_reminders_per_entity?: number | null
          message_class?: string
          name: string
          requires_human_approval?: boolean
          rule_key: string
          send_window_end_hour?: number
          send_window_start_hour?: number
          timezone?: string
          updated_at?: string
          updated_by?: string | null
          window_tolerance_hours?: number | null
        }
        Update: {
          category?: string
          channel_strategy?: string
          cooldown_hours?: number
          description?: string
          enabled?: boolean
          governance_policy_approved?: boolean
          lead_hours?: number | null
          max_reminders_per_entity?: number | null
          message_class?: string
          name?: string
          requires_human_approval?: boolean
          rule_key?: string
          send_window_end_hour?: number
          send_window_start_hour?: number
          timezone?: string
          updated_at?: string
          updated_by?: string | null
          window_tolerance_hours?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "communication_automation_rules_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_delivery_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          message_id: string
          occurred_at: string | null
          payload_json: Json
          provider: string
          provider_event_id: string | null
          status: string | null
        }
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          message_id: string
          occurred_at?: string | null
          payload_json?: Json
          provider: string
          provider_event_id?: string | null
          status?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          message_id?: string
          occurred_at?: string | null
          payload_json?: Json
          provider?: string
          provider_event_id?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communication_delivery_events_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "communication_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_messages: {
        Row: {
          attempt_count: number
          blocked_reason: string | null
          body_snapshot: string
          cancellation_reason: string | null
          cancelled_at: string | null
          category: string
          channel: string
          claim_token: string | null
          created_at: string
          created_by: string | null
          delivered_at: string | null
          document_id: string | null
          document_kind: string | null
          failed_at: string | null
          failure_category: string | null
          guardian_id: string | null
          id: string
          idempotency_key: string
          last_attempted_at: string | null
          last_error: string | null
          lease_expires_at: string | null
          manual_retry_count: number
          max_attempts: number
          message_class: string
          next_attempt_at: string
          organization_id: string | null
          processing_started_at: string | null
          provider: string | null
          provider_language_snapshot: string
          provider_message_id: string | null
          provider_template_name_snapshot: string | null
          read_at: string | null
          recipient_email: string | null
          recipient_name: string
          recipient_phone: string | null
          recipient_profile_id: string | null
          recipient_role: string
          related_id: string | null
          related_type: string | null
          scheduled_at: string
          sent_at: string | null
          status: string
          student_id: string | null
          subject_snapshot: string | null
          template_id: string | null
          template_key: string
          template_version: number
          trigger_event: string
          unknown_at: string | null
          updated_at: string
          variable_names_snapshot: Json
          variables_json: Json
        }
        Insert: {
          attempt_count?: number
          blocked_reason?: string | null
          body_snapshot: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          category: string
          channel: string
          claim_token?: string | null
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          document_id?: string | null
          document_kind?: string | null
          failed_at?: string | null
          failure_category?: string | null
          guardian_id?: string | null
          id?: string
          idempotency_key: string
          last_attempted_at?: string | null
          last_error?: string | null
          lease_expires_at?: string | null
          manual_retry_count?: number
          max_attempts?: number
          message_class?: string
          next_attempt_at?: string
          organization_id?: string | null
          processing_started_at?: string | null
          provider?: string | null
          provider_language_snapshot?: string
          provider_message_id?: string | null
          provider_template_name_snapshot?: string | null
          read_at?: string | null
          recipient_email?: string | null
          recipient_name: string
          recipient_phone?: string | null
          recipient_profile_id?: string | null
          recipient_role?: string
          related_id?: string | null
          related_type?: string | null
          scheduled_at?: string
          sent_at?: string | null
          status?: string
          student_id?: string | null
          subject_snapshot?: string | null
          template_id?: string | null
          template_key: string
          template_version: number
          trigger_event?: string
          unknown_at?: string | null
          updated_at?: string
          variable_names_snapshot?: Json
          variables_json?: Json
        }
        Update: {
          attempt_count?: number
          blocked_reason?: string | null
          body_snapshot?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          category?: string
          channel?: string
          claim_token?: string | null
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          document_id?: string | null
          document_kind?: string | null
          failed_at?: string | null
          failure_category?: string | null
          guardian_id?: string | null
          id?: string
          idempotency_key?: string
          last_attempted_at?: string | null
          last_error?: string | null
          lease_expires_at?: string | null
          manual_retry_count?: number
          max_attempts?: number
          message_class?: string
          next_attempt_at?: string
          organization_id?: string | null
          processing_started_at?: string | null
          provider?: string | null
          provider_language_snapshot?: string
          provider_message_id?: string | null
          provider_template_name_snapshot?: string | null
          read_at?: string | null
          recipient_email?: string | null
          recipient_name?: string
          recipient_phone?: string | null
          recipient_profile_id?: string | null
          recipient_role?: string
          related_id?: string | null
          related_type?: string | null
          scheduled_at?: string
          sent_at?: string | null
          status?: string
          student_id?: string | null
          subject_snapshot?: string | null
          template_id?: string | null
          template_key?: string
          template_version?: number
          trigger_event?: string
          unknown_at?: string | null
          updated_at?: string
          variable_names_snapshot?: Json
          variables_json?: Json
        }
        Relationships: [
          {
            foreignKeyName: "communication_messages_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_messages_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["billing_guardian_id"]
          },
          {
            foreignKeyName: "communication_messages_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["guardian_id"]
          },
          {
            foreignKeyName: "communication_messages_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_messages_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["billing_guardian_id"]
          },
          {
            foreignKeyName: "communication_messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_messages_recipient_profile_id_fkey"
            columns: ["recipient_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_messages_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "communication_messages_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "communication_messages_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_messages_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "communication_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_preferences: {
        Row: {
          academic_updates_enabled: boolean
          created_at: string
          email_enabled: boolean
          marketing_opt_in: boolean
          notes: string | null
          payment_reminders_enabled: boolean
          session_reminders_enabled: boolean
          student_id: string
          updated_at: string
          updated_by: string | null
          whatsapp_enabled: boolean
        }
        Insert: {
          academic_updates_enabled?: boolean
          created_at?: string
          email_enabled?: boolean
          marketing_opt_in?: boolean
          notes?: string | null
          payment_reminders_enabled?: boolean
          session_reminders_enabled?: boolean
          student_id: string
          updated_at?: string
          updated_by?: string | null
          whatsapp_enabled?: boolean
        }
        Update: {
          academic_updates_enabled?: boolean
          created_at?: string
          email_enabled?: boolean
          marketing_opt_in?: boolean
          notes?: string | null
          payment_reminders_enabled?: boolean
          session_reminders_enabled?: boolean
          student_id?: string
          updated_at?: string
          updated_by?: string | null
          whatsapp_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "communication_preferences_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "communication_preferences_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "communication_preferences_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_preferences_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_template_versions: {
        Row: {
          active: boolean
          body: string
          category: string
          change_summary: string | null
          channel: string
          created_at: string
          created_by: string | null
          id: string
          message_class: string
          name: string
          provider_language: string
          provider_template_name: string | null
          provider_template_status: string
          requires_human_approval: boolean
          subject: string | null
          template_id: string
          template_key: string
          variable_names: Json
          version: number
        }
        Insert: {
          active?: boolean
          body: string
          category: string
          change_summary?: string | null
          channel: string
          created_at?: string
          created_by?: string | null
          id?: string
          message_class?: string
          name: string
          provider_language?: string
          provider_template_name?: string | null
          provider_template_status?: string
          requires_human_approval?: boolean
          subject?: string | null
          template_id: string
          template_key: string
          variable_names?: Json
          version: number
        }
        Update: {
          active?: boolean
          body?: string
          category?: string
          change_summary?: string | null
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          message_class?: string
          name?: string
          provider_language?: string
          provider_template_name?: string | null
          provider_template_status?: string
          requires_human_approval?: boolean
          subject?: string | null
          template_id?: string
          template_key?: string
          variable_names?: Json
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "communication_template_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_template_versions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "communication_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_templates: {
        Row: {
          active: boolean
          body: string
          category: string
          channel: string
          created_at: string
          created_by: string | null
          id: string
          key: string
          message_class: string
          name: string
          provider_language: string
          provider_template_name: string | null
          provider_template_status: string
          requires_human_approval: boolean
          subject: string | null
          updated_at: string
          variable_names: Json
          version: number
        }
        Insert: {
          active?: boolean
          body: string
          category: string
          channel: string
          created_at?: string
          created_by?: string | null
          id?: string
          key: string
          message_class?: string
          name: string
          provider_language?: string
          provider_template_name?: string | null
          provider_template_status?: string
          requires_human_approval?: boolean
          subject?: string | null
          updated_at?: string
          variable_names?: Json
          version?: number
        }
        Update: {
          active?: boolean
          body?: string
          category?: string
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          key?: string
          message_class?: string
          name?: string
          provider_language?: string
          provider_template_name?: string | null
          provider_template_status?: string
          requires_human_approval?: boolean
          subject?: string | null
          updated_at?: string
          variable_names?: Json
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "communication_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_answers: {
        Row: {
          body: string
          created_at: string
          id: string
          is_verified: boolean
          moderation_state: Database["public"]["Enums"]["community_moderation_state"]
          profile_id: string
          question_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          is_verified?: boolean
          moderation_state?: Database["public"]["Enums"]["community_moderation_state"]
          profile_id: string
          question_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_verified?: boolean
          moderation_state?: Database["public"]["Enums"]["community_moderation_state"]
          profile_id?: string
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_answers_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "community_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      community_challenge_submissions: {
        Row: {
          challenge_id: string
          content: string
          created_at: string
          id: string
          profile_id: string
        }
        Insert: {
          challenge_id: string
          content: string
          created_at?: string
          id?: string
          profile_id: string
        }
        Update: {
          challenge_id?: string
          content?: string
          created_at?: string
          id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_challenge_submissions_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "community_challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_challenge_submissions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_challenges: {
        Row: {
          created_at: string
          created_by: string | null
          grade: string | null
          id: string
          subject: string
          title: string
          week_end: string
          week_start: string
          xp_reward: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          grade?: string | null
          id?: string
          subject: string
          title: string
          week_end: string
          week_start: string
          xp_reward: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          grade?: string | null
          id?: string
          subject?: string
          title?: string
          week_end?: string
          week_start?: string
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_challenges_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_questions: {
        Row: {
          body: string
          created_at: string
          id: string
          moderation_flags: Json
          moderation_state: Database["public"]["Enums"]["community_moderation_state"]
          profile_id: string
          status: Database["public"]["Enums"]["community_question_status"]
          subject: string
          title: string
          topic: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          moderation_flags?: Json
          moderation_state?: Database["public"]["Enums"]["community_moderation_state"]
          profile_id: string
          status?: Database["public"]["Enums"]["community_question_status"]
          subject: string
          title: string
          topic: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          moderation_flags?: Json
          moderation_state?: Database["public"]["Enums"]["community_moderation_state"]
          profile_id?: string
          status?: Database["public"]["Enums"]["community_question_status"]
          subject?: string
          title?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_questions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_room_members: {
        Row: {
          id: string
          joined_at: string
          profile_id: string
          room_id: string
        }
        Insert: {
          id?: string
          joined_at?: string
          profile_id: string
          room_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          profile_id?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_room_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_room_members_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "community_study_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      community_room_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          moderation_flags: Json
          moderation_state: Database["public"]["Enums"]["community_moderation_state"]
          profile_id: string
          room_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          moderation_flags?: Json
          moderation_state?: Database["public"]["Enums"]["community_moderation_state"]
          profile_id: string
          room_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          moderation_flags?: Json
          moderation_state?: Database["public"]["Enums"]["community_moderation_state"]
          profile_id?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_room_messages_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_room_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "community_study_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      community_study_rooms: {
        Row: {
          created_at: string
          created_by: string | null
          grade: string | null
          id: string
          subject: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          grade?: string | null
          id?: string
          subject: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          grade?: string | null
          id?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_study_rooms_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      competency_evidence: {
        Row: {
          cognitive_level: string | null
          competency: string
          id: string
          recorded_at: string
          rubric_criterion_id: string
          score: number
          source_submission_id: string
          student_id: string
          subject_id: string | null
        }
        Insert: {
          cognitive_level?: string | null
          competency: string
          id?: string
          recorded_at?: string
          rubric_criterion_id: string
          score: number
          source_submission_id: string
          student_id: string
          subject_id?: string | null
        }
        Update: {
          cognitive_level?: string | null
          competency?: string
          id?: string
          recorded_at?: string
          rubric_criterion_id?: string
          score?: number
          source_submission_id?: string
          student_id?: string
          subject_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "competency_evidence_source_submission_id_fkey"
            columns: ["source_submission_id"]
            isOneToOne: false
            referencedRelation: "assignment_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competency_evidence_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "competency_evidence_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "competency_evidence_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competency_evidence_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_areas: {
        Row: {
          code: string
          created_at: string
          curriculum_version_id: string
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          curriculum_version_id: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          curriculum_version_id?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_areas_curriculum_version_id_fkey"
            columns: ["curriculum_version_id"]
            isOneToOne: false
            referencedRelation: "curriculum_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_question_types: {
        Row: {
          cognitive_demand: string
          created_at: string
          description: string
          id: string
          is_active: boolean
          question_type_code: string
          representation: string
          review_status: string
          skill_id: string
          source_reference: string
          title: string
          updated_at: string
        }
        Insert: {
          cognitive_demand: string
          created_at?: string
          description: string
          id?: string
          is_active?: boolean
          question_type_code: string
          representation: string
          review_status?: string
          skill_id: string
          source_reference: string
          title: string
          updated_at?: string
        }
        Update: {
          cognitive_demand?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          question_type_code?: string
          representation?: string
          review_status?: string
          skill_id?: string
          source_reference?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_question_types_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_skills: {
        Row: {
          cognitive_level: string | null
          created_at: string
          curriculum: string
          description: string | null
          grade: string
          id: string
          is_active: boolean
          review_status: string
          reviewed_at: string | null
          reviewed_by_profile_id: string | null
          skill_code: string
          strand: string
          subject_id: string
          title: string
          topic: string
          updated_at: string
        }
        Insert: {
          cognitive_level?: string | null
          created_at?: string
          curriculum?: string
          description?: string | null
          grade: string
          id?: string
          is_active?: boolean
          review_status?: string
          reviewed_at?: string | null
          reviewed_by_profile_id?: string | null
          skill_code: string
          strand: string
          subject_id: string
          title: string
          topic: string
          updated_at?: string
        }
        Update: {
          cognitive_level?: string | null
          created_at?: string
          curriculum?: string
          description?: string | null
          grade?: string
          id?: string
          is_active?: boolean
          review_status?: string
          reviewed_at?: string | null
          reviewed_by_profile_id?: string | null
          skill_code?: string
          strand?: string
          subject_id?: string
          title?: string
          topic?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_skills_reviewed_by_profile_id_fkey"
            columns: ["reviewed_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_skills_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_sources: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          curriculum_version_id: string
          id: string
          notes: string | null
          reference_uri: string | null
          source_tier: Database["public"]["Enums"]["curriculum_source_tier"]
          source_version: string | null
          title: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          curriculum_version_id: string
          id?: string
          notes?: string | null
          reference_uri?: string | null
          source_tier: Database["public"]["Enums"]["curriculum_source_tier"]
          source_version?: string | null
          title: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          curriculum_version_id?: string
          id?: string
          notes?: string | null
          reference_uri?: string | null
          source_tier?: Database["public"]["Enums"]["curriculum_source_tier"]
          source_version?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_sources_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_sources_curriculum_version_id_fkey"
            columns: ["curriculum_version_id"]
            isOneToOne: false
            referencedRelation: "curriculum_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_topics: {
        Row: {
          code: string
          created_at: string
          curriculum_area_id: string
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          name: string
          term: number | null
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          curriculum_area_id: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          term?: number | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          curriculum_area_id?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          term?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_topics_curriculum_area_id_fkey"
            columns: ["curriculum_area_id"]
            isOneToOne: false
            referencedRelation: "curriculum_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_versions: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          grade: string
          id: string
          is_active: boolean
          name: string
          subject_id: string
          updated_at: string
          valid_from: string
          valid_until: string | null
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          grade: string
          id?: string
          is_active?: boolean
          name: string
          subject_id: string
          updated_at?: string
          valid_from: string
          valid_until?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          grade?: string
          id?: string
          is_active?: boolean
          name?: string
          subject_id?: string
          updated_at?: string
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_versions_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      diagnostic_blueprint_questions: {
        Row: {
          diagnostic_blueprint_id: string
          purpose: string
          question_version_id: string
          sequence_number: number
        }
        Insert: {
          diagnostic_blueprint_id: string
          purpose: string
          question_version_id: string
          sequence_number: number
        }
        Update: {
          diagnostic_blueprint_id?: string
          purpose?: string
          question_version_id?: string
          sequence_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "diagnostic_blueprint_questions_diagnostic_blueprint_id_fkey"
            columns: ["diagnostic_blueprint_id"]
            isOneToOne: false
            referencedRelation: "diagnostic_blueprints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "diagnostic_blueprint_questions_question_version_id_fkey"
            columns: ["question_version_id"]
            isOneToOne: false
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      diagnostic_blueprints: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          curriculum_version_id: string
          description: string
          id: string
          maximum_item_count: number
          minimum_item_count: number
          name: string
          review_notes: string | null
          review_status: Database["public"]["Enums"]["question_review_status"]
          reviewed_at: string | null
          reviewed_by: string | null
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          curriculum_version_id: string
          description: string
          id?: string
          maximum_item_count: number
          minimum_item_count: number
          name: string
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          curriculum_version_id?: string
          description?: string
          id?: string
          maximum_item_count?: number
          minimum_item_count?: number
          name?: string
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "diagnostic_blueprints_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "diagnostic_blueprints_curriculum_version_id_fkey"
            columns: ["curriculum_version_id"]
            isOneToOne: false
            referencedRelation: "curriculum_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "diagnostic_blueprints_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      edge_function_rate_limit_events: {
        Row: {
          created_at: string
          function_name: string
          id: string
          subject_id: string
        }
        Insert: {
          created_at?: string
          function_name: string
          id?: string
          subject_id: string
        }
        Update: {
          created_at?: string
          function_name?: string
          id?: string
          subject_id?: string
        }
        Relationships: []
      }
      finance_expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          id: string
          notes: string | null
          spent_on: string
          voided_on: string | null
        }
        Insert: {
          amount: number
          category: string
          created_at?: string
          id: string
          notes?: string | null
          spent_on: string
          voided_on?: string | null
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          id?: string
          notes?: string | null
          spent_on?: string
          voided_on?: string | null
        }
        Relationships: []
      }
      grade9_learning_recommendations: {
        Row: {
          closed_at: string | null
          created_at: string
          id: string
          mastery_evaluation_id: string | null
          reason: string
          recommendation_type: Database["public"]["Enums"]["intervention_type"]
          recommended_sequence: string[]
          rule_set_id: string
          skill_id: string
          status: Database["public"]["Enums"]["recommendation_status"]
          student_id: string
        }
        Insert: {
          closed_at?: string | null
          created_at?: string
          id?: string
          mastery_evaluation_id?: string | null
          reason: string
          recommendation_type: Database["public"]["Enums"]["intervention_type"]
          recommended_sequence?: string[]
          rule_set_id: string
          skill_id: string
          status?: Database["public"]["Enums"]["recommendation_status"]
          student_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          id?: string
          mastery_evaluation_id?: string | null
          reason?: string
          recommendation_type?: Database["public"]["Enums"]["intervention_type"]
          recommended_sequence?: string[]
          rule_set_id?: string
          skill_id?: string
          status?: Database["public"]["Enums"]["recommendation_status"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "grade9_learning_recommendations_mastery_evaluation_id_fkey"
            columns: ["mastery_evaluation_id"]
            isOneToOne: false
            referencedRelation: "skill_mastery_evaluations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade9_learning_recommendations_rule_set_id_fkey"
            columns: ["rule_set_id"]
            isOneToOne: false
            referencedRelation: "recommendation_rule_sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade9_learning_recommendations_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade9_learning_recommendations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "grade9_learning_recommendations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "grade9_learning_recommendations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      grade9_skill_metadata: {
        Row: {
          curriculum_skill_id: string
          curriculum_topic_id: string
          curriculum_version_id: string
          display_order: number
          parent_curriculum_skill_id: string | null
          term: number | null
          valid_from: string
          valid_until: string | null
        }
        Insert: {
          curriculum_skill_id: string
          curriculum_topic_id: string
          curriculum_version_id: string
          display_order?: number
          parent_curriculum_skill_id?: string | null
          term?: number | null
          valid_from: string
          valid_until?: string | null
        }
        Update: {
          curriculum_skill_id?: string
          curriculum_topic_id?: string
          curriculum_version_id?: string
          display_order?: number
          parent_curriculum_skill_id?: string | null
          term?: number | null
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grade9_skill_metadata_curriculum_skill_id_fkey"
            columns: ["curriculum_skill_id"]
            isOneToOne: true
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade9_skill_metadata_curriculum_topic_id_fkey"
            columns: ["curriculum_topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade9_skill_metadata_curriculum_version_id_fkey"
            columns: ["curriculum_version_id"]
            isOneToOne: false
            referencedRelation: "curriculum_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade9_skill_metadata_parent_curriculum_skill_id_fkey"
            columns: ["parent_curriculum_skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      grade9_worksheet_question_sources: {
        Row: {
          created_at: string
          curriculum_topic_id: string | null
          permission_reference: string
          prompt_sha256: string
          question_version_id: string
          source_record_id: string
          source_sha256: string
        }
        Insert: {
          created_at?: string
          curriculum_topic_id?: string | null
          permission_reference: string
          prompt_sha256: string
          question_version_id: string
          source_record_id: string
          source_sha256: string
        }
        Update: {
          created_at?: string
          curriculum_topic_id?: string | null
          permission_reference?: string
          prompt_sha256?: string
          question_version_id?: string
          source_record_id?: string
          source_sha256?: string
        }
        Relationships: [
          {
            foreignKeyName: "grade9_worksheet_question_sources_curriculum_topic_id_fkey"
            columns: ["curriculum_topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade9_worksheet_question_sources_question_version_id_fkey"
            columns: ["question_version_id"]
            isOneToOne: true
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      guardians: {
        Row: {
          archived_at: string | null
          billing_address: string | null
          communication_preference: string
          created_at: string
          email: string | null
          full_name: string
          household_name: string | null
          id: string
          notes: string | null
          phone: string | null
          profile_id: string | null
          status: Database["public"]["Enums"]["record_status"]
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          billing_address?: string | null
          communication_preference?: string
          created_at?: string
          email?: string | null
          full_name: string
          household_name?: string | null
          id?: string
          notes?: string | null
          phone?: string | null
          profile_id?: string | null
          status?: Database["public"]["Enums"]["record_status"]
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          billing_address?: string | null
          communication_preference?: string
          created_at?: string
          email?: string | null
          full_name?: string
          household_name?: string | null
          id?: string
          notes?: string | null
          phone?: string | null
          profile_id?: string | null
          status?: Database["public"]["Enums"]["record_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guardians_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      independent_practice_questions: {
        Row: {
          assigned_at: string
          attempt_id: string | null
          attempt_key: string
          hint_ids: string[]
          item_id: string
          position: number
          reason: string
          session_id: string
          skill_id: string
          version_id: string
        }
        Insert: {
          assigned_at?: string
          attempt_id?: string | null
          attempt_key?: string
          hint_ids?: string[]
          item_id: string
          position: number
          reason: string
          session_id: string
          skill_id: string
          version_id: string
        }
        Update: {
          assigned_at?: string
          attempt_id?: string | null
          attempt_key?: string
          hint_ids?: string[]
          item_id?: string
          position?: number
          reason?: string
          session_id?: string
          skill_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "independent_practice_questions_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "learning_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "independent_practice_questions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "question_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "independent_practice_questions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "independent_practice_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "independent_practice_questions_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "independent_practice_questions_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      independent_practice_sessions: {
        Row: {
          cognitive_level:
            | Database["public"]["Enums"]["caps_cognitive_level"]
            | null
          completed_at: string | null
          created_at: string
          id: string
          initial_difficulty: number
          question_limit: number
          request_id: string
          skill_id: string | null
          student_id: string
          topic_id: string
        }
        Insert: {
          cognitive_level?:
            | Database["public"]["Enums"]["caps_cognitive_level"]
            | null
          completed_at?: string | null
          created_at?: string
          id?: string
          initial_difficulty: number
          question_limit: number
          request_id: string
          skill_id?: string | null
          student_id: string
          topic_id: string
        }
        Update: {
          cognitive_level?:
            | Database["public"]["Enums"]["caps_cognitive_level"]
            | null
          completed_at?: string | null
          created_at?: string
          id?: string
          initial_difficulty?: number
          question_limit?: number
          request_id?: string
          skill_id?: string | null
          student_id?: string
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "independent_practice_sessions_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "independent_practice_sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "independent_practice_sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "independent_practice_sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "independent_practice_sessions_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      intervention_catalogue: {
        Row: {
          code: string
          created_at: string
          description: string
          id: string
          intervention_type: Database["public"]["Enums"]["intervention_type"]
          is_active: boolean
          name: string
        }
        Insert: {
          code: string
          created_at?: string
          description: string
          id?: string
          intervention_type: Database["public"]["Enums"]["intervention_type"]
          is_active?: boolean
          name: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string
          id?: string
          intervention_type?: Database["public"]["Enums"]["intervention_type"]
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      intervention_outcomes: {
        Row: {
          id: string
          learning_attempt_skill_evidence_id: string | null
          mastery_evaluation_id: string | null
          outcome_note: string | null
          outcome_stage: string
          recorded_at: string
          tutor_intervention_id: string
        }
        Insert: {
          id?: string
          learning_attempt_skill_evidence_id?: string | null
          mastery_evaluation_id?: string | null
          outcome_note?: string | null
          outcome_stage: string
          recorded_at?: string
          tutor_intervention_id: string
        }
        Update: {
          id?: string
          learning_attempt_skill_evidence_id?: string | null
          mastery_evaluation_id?: string | null
          outcome_note?: string | null
          outcome_stage?: string
          recorded_at?: string
          tutor_intervention_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "intervention_outcomes_learning_attempt_skill_evidence_id_fkey"
            columns: ["learning_attempt_skill_evidence_id"]
            isOneToOne: false
            referencedRelation: "learning_attempt_skill_evidence"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intervention_outcomes_mastery_evaluation_id_fkey"
            columns: ["mastery_evaluation_id"]
            isOneToOne: false
            referencedRelation: "skill_mastery_evaluations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intervention_outcomes_tutor_intervention_id_fkey"
            columns: ["tutor_intervention_id"]
            isOneToOne: false
            referencedRelation: "tutor_interventions"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_issuer_settings: {
        Row: {
          details: Json
          id: boolean
          updated_at: string
        }
        Insert: {
          details: Json
          id?: boolean
          updated_at?: string
        }
        Update: {
          details?: Json
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      invoice_lines: {
        Row: {
          adjustment_id: string | null
          amount: number
          description: string
          group_session_flat_rate: boolean
          id: string
          invoice_id: string
          line_type: Database["public"]["Enums"]["invoice_line_type"]
          minutes: number
          rate: number
          session_id: string | null
        }
        Insert: {
          adjustment_id?: string | null
          amount: number
          description: string
          group_session_flat_rate?: boolean
          id?: string
          invoice_id: string
          line_type?: Database["public"]["Enums"]["invoice_line_type"]
          minutes: number
          rate: number
          session_id?: string | null
        }
        Update: {
          adjustment_id?: string | null
          amount?: number
          description?: string
          group_session_flat_rate?: boolean
          id?: string
          invoice_id?: string
          line_type?: Database["public"]["Enums"]["invoice_line_type"]
          minutes?: number
          rate?: number
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_lines_adjustment_id_fkey"
            columns: ["adjustment_id"]
            isOneToOne: false
            referencedRelation: "adjustments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "finance_payroll_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "tutor_payroll_statements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_lines_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "invoice_billable_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_lines_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_lines_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "tutoring_calendar_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          created_at: string
          id: string
          invoice_number: string
          period_end: string
          period_start: string
          status: Database["public"]["Enums"]["invoice_status"]
          total_amount: number
          tutor_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invoice_number: string
          period_end: string
          period_start: string
          status?: Database["public"]["Enums"]["invoice_status"]
          total_amount: number
          tutor_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invoice_number?: string
          period_end?: string
          period_start?: string
          status?: Database["public"]["Enums"]["invoice_status"]
          total_amount?: number
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "invoices_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_activity_progress: {
        Row: {
          completed_at: string | null
          id: string
          learning_activity_template_id: string
          started_at: string
          status: string
          student_id: string
        }
        Insert: {
          completed_at?: string | null
          id?: string
          learning_activity_template_id: string
          started_at?: string
          status?: string
          student_id: string
        }
        Update: {
          completed_at?: string | null
          id?: string
          learning_activity_template_id?: string
          started_at?: string
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learner_activity_progress_learning_activity_template_id_fkey"
            columns: ["learning_activity_template_id"]
            isOneToOne: false
            referencedRelation: "learning_activity_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_activity_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learner_activity_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learner_activity_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_misconception_evidence: {
        Row: {
          created_at: string
          id: string
          learner_misconception_id: string
          learning_attempt_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          learner_misconception_id: string
          learning_attempt_id: string
        }
        Update: {
          created_at?: string
          id?: string
          learner_misconception_id?: string
          learning_attempt_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learner_misconception_evidence_learner_misconception_id_fkey"
            columns: ["learner_misconception_id"]
            isOneToOne: false
            referencedRelation: "learner_misconceptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_misconception_evidence_learning_attempt_id_fkey"
            columns: ["learning_attempt_id"]
            isOneToOne: false
            referencedRelation: "learning_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_misconceptions: {
        Row: {
          created_at: string
          determined_at: string
          determined_by: string | null
          id: string
          misconception_id: string
          reason: string | null
          state: Database["public"]["Enums"]["misconception_state"]
          student_id: string
        }
        Insert: {
          created_at?: string
          determined_at?: string
          determined_by?: string | null
          id?: string
          misconception_id: string
          reason?: string | null
          state: Database["public"]["Enums"]["misconception_state"]
          student_id: string
        }
        Update: {
          created_at?: string
          determined_at?: string
          determined_by?: string | null
          id?: string
          misconception_id?: string
          reason?: string | null
          state?: Database["public"]["Enums"]["misconception_state"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learner_misconceptions_determined_by_fkey"
            columns: ["determined_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_misconceptions_misconception_id_fkey"
            columns: ["misconception_id"]
            isOneToOne: false
            referencedRelation: "misconceptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_misconceptions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learner_misconceptions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learner_misconceptions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_question_type_state: {
        Row: {
          calculation_version: string
          computed_at: string
          confidence: number
          evidence_count: number
          instructional_state: string
          internal_score: number | null
          question_type_id: string
          recent_trend: number | null
          student_id: string
        }
        Insert: {
          calculation_version?: string
          computed_at?: string
          confidence: number
          evidence_count: number
          instructional_state: string
          internal_score?: number | null
          question_type_id: string
          recent_trend?: number | null
          student_id: string
        }
        Update: {
          calculation_version?: string
          computed_at?: string
          confidence?: number
          evidence_count?: number
          instructional_state?: string
          internal_score?: number | null
          question_type_id?: string
          recent_trend?: number | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learner_question_type_state_question_type_id_fkey"
            columns: ["question_type_id"]
            isOneToOne: false
            referencedRelation: "curriculum_question_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_question_type_state_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learner_question_type_state_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learner_question_type_state_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_skill_state: {
        Row: {
          calculation_version: string
          computed_at: string
          confidence: number
          evidence_count: number
          evidence_window_end: string | null
          evidence_window_start: string | null
          instructional_state: string
          internal_score: number | null
          recent_trend: number | null
          skill_id: string
          student_id: string
        }
        Insert: {
          calculation_version?: string
          computed_at?: string
          confidence: number
          evidence_count: number
          evidence_window_end?: string | null
          evidence_window_start?: string | null
          instructional_state: string
          internal_score?: number | null
          recent_trend?: number | null
          skill_id: string
          student_id: string
        }
        Update: {
          calculation_version?: string
          computed_at?: string
          confidence?: number
          evidence_count?: number
          evidence_window_end?: string | null
          evidence_window_start?: string | null
          instructional_state?: string
          internal_score?: number | null
          recent_trend?: number | null
          skill_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learner_skill_state_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_skill_state_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learner_skill_state_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learner_skill_state_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_activities: {
        Row: {
          accessibility_notes: string | null
          activity_type: string
          content_reference: string
          created_at: string
          estimated_minutes: number
          grade: string
          id: string
          is_active: boolean
          review_status: string
          reviewed_at: string | null
          reviewed_by_profile_id: string | null
          subject_id: string
          summary: string | null
          title: string
          updated_at: string
        }
        Insert: {
          accessibility_notes?: string | null
          activity_type: string
          content_reference: string
          created_at?: string
          estimated_minutes: number
          grade: string
          id?: string
          is_active?: boolean
          review_status?: string
          reviewed_at?: string | null
          reviewed_by_profile_id?: string | null
          subject_id: string
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          accessibility_notes?: string | null
          activity_type?: string
          content_reference?: string
          created_at?: string
          estimated_minutes?: number
          grade?: string
          id?: string
          is_active?: boolean
          review_status?: string
          reviewed_at?: string | null
          reviewed_by_profile_id?: string | null
          subject_id?: string
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_activities_reviewed_by_profile_id_fkey"
            columns: ["reviewed_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_activities_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_activity_stage_questions: {
        Row: {
          display_order: number
          learning_activity_stage_id: string
          question_version_id: string
        }
        Insert: {
          display_order?: number
          learning_activity_stage_id: string
          question_version_id: string
        }
        Update: {
          display_order?: number
          learning_activity_stage_id?: string
          question_version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_activity_stage_questio_learning_activity_stage_id_fkey"
            columns: ["learning_activity_stage_id"]
            isOneToOne: false
            referencedRelation: "learning_activity_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_activity_stage_questions_question_version_id_fkey"
            columns: ["question_version_id"]
            isOneToOne: false
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_activity_stages: {
        Row: {
          created_at: string
          id: string
          learner_instruction: string
          learning_activity_template_id: string
          sequence_number: number
          stage_type: Database["public"]["Enums"]["learning_activity_stage_type"]
          tutor_instruction: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          learner_instruction: string
          learning_activity_template_id: string
          sequence_number: number
          stage_type: Database["public"]["Enums"]["learning_activity_stage_type"]
          tutor_instruction?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          learner_instruction?: string
          learning_activity_template_id?: string
          sequence_number?: number
          stage_type?: Database["public"]["Enums"]["learning_activity_stage_type"]
          tutor_instruction?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_activity_stages_learning_activity_template_id_fkey"
            columns: ["learning_activity_template_id"]
            isOneToOne: false
            referencedRelation: "learning_activity_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_activity_templates: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          curriculum_version_id: string
          description: string
          id: string
          review_notes: string | null
          review_status: Database["public"]["Enums"]["question_review_status"]
          reviewed_at: string | null
          reviewed_by: string | null
          source_tier: Database["public"]["Enums"]["curriculum_source_tier"]
          target_skill_id: string
          title: string
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          curriculum_version_id: string
          description: string
          id?: string
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_tier?: Database["public"]["Enums"]["curriculum_source_tier"]
          target_skill_id: string
          title: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          curriculum_version_id?: string
          description?: string
          id?: string
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_tier?: Database["public"]["Enums"]["curriculum_source_tier"]
          target_skill_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_activity_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_activity_templates_curriculum_version_id_fkey"
            columns: ["curriculum_version_id"]
            isOneToOne: false
            referencedRelation: "curriculum_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_activity_templates_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_activity_templates_target_skill_id_fkey"
            columns: ["target_skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_assessment_definition_questions: {
        Row: {
          display_order: number
          learning_assessment_definition_id: string
          question_version_id: string
        }
        Insert: {
          display_order: number
          learning_assessment_definition_id: string
          question_version_id: string
        }
        Update: {
          display_order?: number
          learning_assessment_definition_id?: string
          question_version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_assessment_definitio_learning_assessment_definiti_fkey"
            columns: ["learning_assessment_definition_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_definition_questio_question_version_id_fkey"
            columns: ["question_version_id"]
            isOneToOne: false
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_assessment_definitions: {
        Row: {
          assessment_route: string
          assessment_type: string
          code: string
          created_at: string
          created_by: string | null
          curriculum_topic_id: string | null
          curriculum_version_id: string
          description: string | null
          duration_minutes: number
          form_code: string
          id: string
          name: string
          question_order_mode: string
          reassessment_of_definition_id: string | null
          review_notes: string | null
          review_status: Database["public"]["Enums"]["question_review_status"]
          reviewed_at: string | null
          reviewed_by: string | null
          scored_attempts_per_question: number
          solution_release_policy: string
          term: number | null
          topic_mastery_policy_id: string | null
          updated_at: string
        }
        Insert: {
          assessment_route?: string
          assessment_type: string
          code: string
          created_at?: string
          created_by?: string | null
          curriculum_topic_id?: string | null
          curriculum_version_id: string
          description?: string | null
          duration_minutes: number
          form_code: string
          id?: string
          name: string
          question_order_mode?: string
          reassessment_of_definition_id?: string | null
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          scored_attempts_per_question?: number
          solution_release_policy?: string
          term?: number | null
          topic_mastery_policy_id?: string | null
          updated_at?: string
        }
        Update: {
          assessment_route?: string
          assessment_type?: string
          code?: string
          created_at?: string
          created_by?: string | null
          curriculum_topic_id?: string | null
          curriculum_version_id?: string
          description?: string | null
          duration_minutes?: number
          form_code?: string
          id?: string
          name?: string
          question_order_mode?: string
          reassessment_of_definition_id?: string | null
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          scored_attempts_per_question?: number
          solution_release_policy?: string
          term?: number | null
          topic_mastery_policy_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_assessment_definitio_reassessment_of_definition_i_fkey"
            columns: ["reassessment_of_definition_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_definitions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_definitions_curriculum_topic_id_fkey"
            columns: ["curriculum_topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_definitions_curriculum_version_id_fkey"
            columns: ["curriculum_version_id"]
            isOneToOne: false
            referencedRelation: "curriculum_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_definitions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_definitions_topic_mastery_policy_id_fkey"
            columns: ["topic_mastery_policy_id"]
            isOneToOne: false
            referencedRelation: "topic_mastery_policies"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_assessment_form_questions: {
        Row: {
          learning_assessment_form_version_id: string
          marks_snapshot: number
          options_snapshot: Json
          primary_skill_id: string
          prompt_snapshot: string
          question_version_id: string
          reasoning_classification: string
          sequence_number: number
        }
        Insert: {
          learning_assessment_form_version_id: string
          marks_snapshot: number
          options_snapshot: Json
          primary_skill_id: string
          prompt_snapshot: string
          question_version_id: string
          reasoning_classification: string
          sequence_number: number
        }
        Update: {
          learning_assessment_form_version_id?: string
          marks_snapshot?: number
          options_snapshot?: Json
          primary_skill_id?: string
          prompt_snapshot?: string
          question_version_id?: string
          reasoning_classification?: string
          sequence_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "learning_assessment_form_ques_learning_assessment_form_ver_fkey"
            columns: ["learning_assessment_form_version_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_form_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_form_questions_primary_skill_id_fkey"
            columns: ["primary_skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_form_questions_question_version_id_fkey"
            columns: ["question_version_id"]
            isOneToOne: false
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_assessment_form_solution_releases: {
        Row: {
          learning_assessment_form_version_id: string
          reason: string
          released_at: string
          released_by: string
        }
        Insert: {
          learning_assessment_form_version_id: string
          reason: string
          released_at?: string
          released_by: string
        }
        Update: {
          learning_assessment_form_version_id?: string
          reason?: string
          released_at?: string
          released_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_assessment_form_solu_learning_assessment_form_ver_fkey"
            columns: ["learning_assessment_form_version_id"]
            isOneToOne: true
            referencedRelation: "learning_assessment_form_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_form_solution_releases_released_by_fkey"
            columns: ["released_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_assessment_form_versions: {
        Row: {
          blueprint_snapshot: Json
          created_at: string
          duration_minutes: number
          form_version: number
          id: string
          learning_assessment_definition_id: string
          published_at: string | null
          published_by: string | null
          question_order_mode: string
          retired_at: string | null
          retired_by: string | null
          review_status: Database["public"]["Enums"]["question_review_status"]
          solution_release_policy: string
          topic_mastery_policy_id: string | null
        }
        Insert: {
          blueprint_snapshot?: Json
          created_at?: string
          duration_minutes: number
          form_version: number
          id?: string
          learning_assessment_definition_id: string
          published_at?: string | null
          published_by?: string | null
          question_order_mode: string
          retired_at?: string | null
          retired_by?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          solution_release_policy: string
          topic_mastery_policy_id?: string | null
        }
        Update: {
          blueprint_snapshot?: Json
          created_at?: string
          duration_minutes?: number
          form_version?: number
          id?: string
          learning_assessment_definition_id?: string
          published_at?: string | null
          published_by?: string | null
          question_order_mode?: string
          retired_at?: string | null
          retired_by?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          solution_release_policy?: string
          topic_mastery_policy_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_assessment_form_vers_learning_assessment_definiti_fkey"
            columns: ["learning_assessment_definition_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_form_versions_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_form_versions_retired_by_fkey"
            columns: ["retired_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_form_versions_topic_mastery_policy_id_fkey"
            columns: ["topic_mastery_policy_id"]
            isOneToOne: false
            referencedRelation: "topic_mastery_policies"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_assessment_reassessment_authorizations: {
        Row: {
          authorised_at: string
          authorised_by: string
          expires_at: string | null
          id: string
          prior_session_id: string
          reason: string
          reassessment_definition_id: string
          student_id: string
          used_at: string | null
          used_by_session_id: string | null
        }
        Insert: {
          authorised_at?: string
          authorised_by: string
          expires_at?: string | null
          id?: string
          prior_session_id: string
          reason: string
          reassessment_definition_id: string
          student_id: string
          used_at?: string | null
          used_by_session_id?: string | null
        }
        Update: {
          authorised_at?: string
          authorised_by?: string
          expires_at?: string | null
          id?: string
          prior_session_id?: string
          reason?: string
          reassessment_definition_id?: string
          student_id?: string
          used_at?: string | null
          used_by_session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_assessment_reassessmen_reassessment_definition_id_fkey"
            columns: ["reassessment_definition_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_reassessment_author_used_by_session_id_fkey"
            columns: ["used_by_session_id"]
            isOneToOne: true
            referencedRelation: "learning_assessment_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_reassessment_authoriz_prior_session_id_fkey"
            columns: ["prior_session_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_reassessment_authorizati_authorised_by_fkey"
            columns: ["authorised_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_reassessment_authorizations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_assessment_reassessment_authorizations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_assessment_reassessment_authorizations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_assessment_session_answer_events: {
        Row: {
          created_at: string
          id: string
          idempotency_key: string
          learning_assessment_session_id: string
          learning_assessment_session_question_id: string
          selected_option: string
        }
        Insert: {
          created_at?: string
          id?: string
          idempotency_key: string
          learning_assessment_session_id: string
          learning_assessment_session_question_id: string
          selected_option: string
        }
        Update: {
          created_at?: string
          id?: string
          idempotency_key?: string
          learning_assessment_session_id?: string
          learning_assessment_session_question_id?: string
          selected_option?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_assessment_session__learning_assessment_session__fkey1"
            columns: ["learning_assessment_session_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_session__learning_assessment_session__fkey2"
            columns: ["learning_assessment_session_question_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_session_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_assessment_session_answers: {
        Row: {
          last_event_id: string
          learning_assessment_session_question_id: string
          revision_number: number
          selected_option: string
          updated_at: string
        }
        Insert: {
          last_event_id: string
          learning_assessment_session_question_id: string
          revision_number?: number
          selected_option: string
          updated_at?: string
        }
        Update: {
          last_event_id?: string
          learning_assessment_session_question_id?: string
          revision_number?: number
          selected_option?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_assessment_session_a_learning_assessment_session__fkey"
            columns: ["learning_assessment_session_question_id"]
            isOneToOne: true
            referencedRelation: "learning_assessment_session_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_assessment_session_extensions: {
        Row: {
          added_minutes: number
          authorised_at: string
          authorised_by: string
          extended_expires_at: string
          id: string
          learning_assessment_session_id: string
          previous_expires_at: string
          reason: string
        }
        Insert: {
          added_minutes: number
          authorised_at?: string
          authorised_by: string
          extended_expires_at: string
          id?: string
          learning_assessment_session_id: string
          previous_expires_at: string
          reason: string
        }
        Update: {
          added_minutes?: number
          authorised_at?: string
          authorised_by?: string
          extended_expires_at?: string
          id?: string
          learning_assessment_session_id?: string
          previous_expires_at?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_assessment_session_e_learning_assessment_session__fkey"
            columns: ["learning_assessment_session_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_session_extensions_authorised_by_fkey"
            columns: ["authorised_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_assessment_session_question_results: {
        Row: {
          created_at: string
          id: string
          is_correct: boolean
          learning_assessment_session_id: string
          learning_assessment_session_question_id: string
          marks_available: number
          marks_awarded: number
          reasoning_classification: string
          selected_option: string | null
          skill_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_correct: boolean
          learning_assessment_session_id: string
          learning_assessment_session_question_id: string
          marks_available: number
          marks_awarded: number
          reasoning_classification: string
          selected_option?: string | null
          skill_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_correct?: boolean
          learning_assessment_session_id?: string
          learning_assessment_session_question_id?: string
          marks_available?: number
          marks_awarded?: number
          reasoning_classification?: string
          selected_option?: string | null
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_assessment_session__learning_assessment_session__fkey3"
            columns: ["learning_assessment_session_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_session__learning_assessment_session__fkey4"
            columns: ["learning_assessment_session_question_id"]
            isOneToOne: true
            referencedRelation: "learning_assessment_session_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_session_question_results_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_assessment_session_questions: {
        Row: {
          id: string
          learning_assessment_session_id: string
          marks_snapshot: number
          options_snapshot: Json
          primary_skill_id: string
          prompt_snapshot: string
          question_version_id: string
          reasoning_classification: string
          sequence_number: number
        }
        Insert: {
          id?: string
          learning_assessment_session_id: string
          marks_snapshot: number
          options_snapshot: Json
          primary_skill_id: string
          prompt_snapshot: string
          question_version_id: string
          reasoning_classification: string
          sequence_number: number
        }
        Update: {
          id?: string
          learning_assessment_session_id?: string
          marks_snapshot?: number
          options_snapshot?: Json
          primary_skill_id?: string
          prompt_snapshot?: string
          question_version_id?: string
          reasoning_classification?: string
          sequence_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "learning_assessment_session_q_learning_assessment_session__fkey"
            columns: ["learning_assessment_session_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_session_questions_primary_skill_id_fkey"
            columns: ["primary_skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_session_questions_question_version_id_fkey"
            columns: ["question_version_id"]
            isOneToOne: false
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_assessment_sessions: {
        Row: {
          assessment_type: string
          attempt_number: number
          created_at: string
          curriculum_topic_id: string | null
          curriculum_version_id: string
          expires_at: string
          finalised_at: string | null
          id: string
          learner_recommendation: Json
          learning_assessment_definition_id: string
          learning_assessment_form_version_id: string
          original_expires_at: string
          percentage: number | null
          policy_snapshot: Json
          raw_score: number | null
          reassessment_reason: string | null
          start_idempotency_key: string
          started_at: string
          status: string
          student_id: string
          submitted_at: string | null
          topic_mastery_policy_id: string | null
          total_marks: number | null
        }
        Insert: {
          assessment_type: string
          attempt_number?: number
          created_at?: string
          curriculum_topic_id?: string | null
          curriculum_version_id: string
          expires_at: string
          finalised_at?: string | null
          id?: string
          learner_recommendation?: Json
          learning_assessment_definition_id: string
          learning_assessment_form_version_id: string
          original_expires_at: string
          percentage?: number | null
          policy_snapshot?: Json
          raw_score?: number | null
          reassessment_reason?: string | null
          start_idempotency_key: string
          started_at?: string
          status?: string
          student_id: string
          submitted_at?: string | null
          topic_mastery_policy_id?: string | null
          total_marks?: number | null
        }
        Update: {
          assessment_type?: string
          attempt_number?: number
          created_at?: string
          curriculum_topic_id?: string | null
          curriculum_version_id?: string
          expires_at?: string
          finalised_at?: string | null
          id?: string
          learner_recommendation?: Json
          learning_assessment_definition_id?: string
          learning_assessment_form_version_id?: string
          original_expires_at?: string
          percentage?: number | null
          policy_snapshot?: Json
          raw_score?: number | null
          reassessment_reason?: string | null
          start_idempotency_key?: string
          started_at?: string
          status?: string
          student_id?: string
          submitted_at?: string | null
          topic_mastery_policy_id?: string | null
          total_marks?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_assessment_sessions_curriculum_topic_id_fkey"
            columns: ["curriculum_topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_sessions_curriculum_version_id_fkey"
            columns: ["curriculum_version_id"]
            isOneToOne: false
            referencedRelation: "curriculum_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_sessions_learning_assessment_definitio_fkey"
            columns: ["learning_assessment_definition_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_sessions_learning_assessment_form_vers_fkey"
            columns: ["learning_assessment_form_version_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_form_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_assessment_sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_assessment_sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_assessment_sessions_topic_mastery_policy_id_fkey"
            columns: ["topic_mastery_policy_id"]
            isOneToOne: false
            referencedRelation: "topic_mastery_policies"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_attempt_hint_events: {
        Row: {
          id: string
          learning_attempt_id: string
          opened_at: string
          opened_order: number
          question_hint_id: string
        }
        Insert: {
          id?: string
          learning_attempt_id: string
          opened_at?: string
          opened_order: number
          question_hint_id: string
        }
        Update: {
          id?: string
          learning_attempt_id?: string
          opened_at?: string
          opened_order?: number
          question_hint_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_attempt_hint_events_learning_attempt_id_fkey"
            columns: ["learning_attempt_id"]
            isOneToOne: false
            referencedRelation: "learning_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_attempt_hint_events_question_hint_id_fkey"
            columns: ["question_hint_id"]
            isOneToOne: false
            referencedRelation: "question_hints"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_attempt_reviews: {
        Row: {
          created_at: string
          explanation_code: string
          feedback_note: string | null
          id: string
          learning_attempt_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        Insert: {
          created_at?: string
          explanation_code: string
          feedback_note?: string | null
          id?: string
          learning_attempt_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          explanation_code?: string
          feedback_note?: string | null
          id?: string
          learning_attempt_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_attempt_reviews_learning_attempt_id_fkey"
            columns: ["learning_attempt_id"]
            isOneToOne: true
            referencedRelation: "learning_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_attempt_reviews_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_attempt_skill_evidence: {
        Row: {
          cognitive_level: Database["public"]["Enums"]["caps_cognitive_level"]
          correct: boolean
          id: string
          independence: Database["public"]["Enums"]["attempt_independence"]
          is_target_skill: boolean
          learning_attempt_id: string
          marks_awarded: number | null
          marks_possible: number | null
          recorded_at: string
          skill_id: string
        }
        Insert: {
          cognitive_level: Database["public"]["Enums"]["caps_cognitive_level"]
          correct: boolean
          id?: string
          independence: Database["public"]["Enums"]["attempt_independence"]
          is_target_skill: boolean
          learning_attempt_id: string
          marks_awarded?: number | null
          marks_possible?: number | null
          recorded_at?: string
          skill_id: string
        }
        Update: {
          cognitive_level?: Database["public"]["Enums"]["caps_cognitive_level"]
          correct?: boolean
          id?: string
          independence?: Database["public"]["Enums"]["attempt_independence"]
          is_target_skill?: boolean
          learning_attempt_id?: string
          marks_awarded?: number | null
          marks_possible?: number | null
          recorded_at?: string
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_attempt_skill_evidence_learning_attempt_id_fkey"
            columns: ["learning_attempt_id"]
            isOneToOne: false
            referencedRelation: "learning_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_attempt_skill_evidence_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_attempts: {
        Row: {
          attempt_number: number
          confidence: number | null
          created_at: string
          evaluated_at: string | null
          evaluated_by: string | null
          evidence_context: Database["public"]["Enums"]["evidence_context"]
          id: string
          idempotency_key: string | null
          is_correct: boolean | null
          marks_awarded: number | null
          occurred_at: string
          question_version_id: string
          response: Json
          session_id: string | null
          source_submission_id: string | null
          status: Database["public"]["Enums"]["attempt_status"]
          student_id: string
          time_spent_seconds: number | null
          tutor_observation: string | null
        }
        Insert: {
          attempt_number: number
          confidence?: number | null
          created_at?: string
          evaluated_at?: string | null
          evaluated_by?: string | null
          evidence_context?: Database["public"]["Enums"]["evidence_context"]
          id?: string
          idempotency_key?: string | null
          is_correct?: boolean | null
          marks_awarded?: number | null
          occurred_at?: string
          question_version_id: string
          response?: Json
          session_id?: string | null
          source_submission_id?: string | null
          status?: Database["public"]["Enums"]["attempt_status"]
          student_id: string
          time_spent_seconds?: number | null
          tutor_observation?: string | null
        }
        Update: {
          attempt_number?: number
          confidence?: number | null
          created_at?: string
          evaluated_at?: string | null
          evaluated_by?: string | null
          evidence_context?: Database["public"]["Enums"]["evidence_context"]
          id?: string
          idempotency_key?: string | null
          is_correct?: boolean | null
          marks_awarded?: number | null
          occurred_at?: string
          question_version_id?: string
          response?: Json
          session_id?: string | null
          source_submission_id?: string | null
          status?: Database["public"]["Enums"]["attempt_status"]
          student_id?: string
          time_spent_seconds?: number | null
          tutor_observation?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_attempts_evaluated_by_fkey"
            columns: ["evaluated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_attempts_question_version_id_fkey"
            columns: ["question_version_id"]
            isOneToOne: false
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_attempts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "invoice_billable_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_attempts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_attempts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "tutoring_calendar_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_attempts_source_submission_id_fkey"
            columns: ["source_submission_id"]
            isOneToOne: false
            referencedRelation: "assignment_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_evidence: {
        Row: {
          created_at: string
          created_by_profile_id: string | null
          evidence_type: string
          id: string
          learner_visible: boolean
          observed_at: string
          question_type_id: string | null
          reviewed_at: string
          score: number
          skill_id: string
          source_reference: string
          source_submission_id: string | null
          student_id: string
        }
        Insert: {
          created_at?: string
          created_by_profile_id?: string | null
          evidence_type: string
          id?: string
          learner_visible?: boolean
          observed_at?: string
          question_type_id?: string | null
          reviewed_at?: string
          score: number
          skill_id: string
          source_reference: string
          source_submission_id?: string | null
          student_id: string
        }
        Update: {
          created_at?: string
          created_by_profile_id?: string | null
          evidence_type?: string
          id?: string
          learner_visible?: boolean
          observed_at?: string
          question_type_id?: string | null
          reviewed_at?: string
          score?: number
          skill_id?: string
          source_reference?: string
          source_submission_id?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_evidence_created_by_profile_id_fkey"
            columns: ["created_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_evidence_question_type_id_fkey"
            columns: ["question_type_id"]
            isOneToOne: false
            referencedRelation: "curriculum_question_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_evidence_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_evidence_source_submission_id_fkey"
            columns: ["source_submission_id"]
            isOneToOne: false
            referencedRelation: "assignment_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_evidence_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_evidence_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_evidence_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_goals: {
        Row: {
          category: Database["public"]["Enums"]["learning_goal_category"]
          created_at: string
          created_by: string | null
          current_value: number | null
          description: string | null
          due_date: string | null
          id: string
          organization_id: string
          status: Database["public"]["Enums"]["learning_goal_status"]
          student_id: string
          subject: string | null
          target_value: number | null
          title: string
          updated_at: string
          visible_to_student: boolean
          visible_to_tutor: boolean
        }
        Insert: {
          category?: Database["public"]["Enums"]["learning_goal_category"]
          created_at?: string
          created_by?: string | null
          current_value?: number | null
          description?: string | null
          due_date?: string | null
          id?: string
          organization_id: string
          status?: Database["public"]["Enums"]["learning_goal_status"]
          student_id: string
          subject?: string | null
          target_value?: number | null
          title: string
          updated_at?: string
          visible_to_student?: boolean
          visible_to_tutor?: boolean
        }
        Update: {
          category?: Database["public"]["Enums"]["learning_goal_category"]
          created_at?: string
          created_by?: string | null
          current_value?: number | null
          description?: string | null
          due_date?: string | null
          id?: string
          organization_id?: string
          status?: Database["public"]["Enums"]["learning_goal_status"]
          student_id?: string
          subject?: string | null
          target_value?: number | null
          title?: string
          updated_at?: string
          visible_to_student?: boolean
          visible_to_tutor?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "learning_goals_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_goals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_goals_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_goals_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_goals_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_misconception_rule_sets: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          minimum_independent_correct_attempts: number
          version: number
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          minimum_independent_correct_attempts: number
          version: number
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          minimum_independent_correct_attempts?: number
          version?: number
        }
        Relationships: []
      }
      learning_question_clearances: {
        Row: {
          publication_reference: string
          question_version_id: string
          recorded_at: string
          recorded_by: string
          resolution_note: string
        }
        Insert: {
          publication_reference: string
          question_version_id: string
          recorded_at?: string
          recorded_by: string
          resolution_note: string
        }
        Update: {
          publication_reference?: string
          question_version_id?: string
          recorded_at?: string
          recorded_by?: string
          resolution_note?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_question_clearances_question_version_id_fkey"
            columns: ["question_version_id"]
            isOneToOne: true
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_question_clearances_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_question_import_batches: {
        Row: {
          created_at: string
          fingerprint: string
          id: string
          label: string
          request_key: string
          requested_by: string
          version_ids: string[]
        }
        Insert: {
          created_at?: string
          fingerprint: string
          id?: string
          label: string
          request_key: string
          requested_by: string
          version_ids: string[]
        }
        Update: {
          created_at?: string
          fingerprint?: string
          id?: string
          label?: string
          request_key?: string
          requested_by?: string
          version_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "learning_question_import_batches_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_question_sources: {
        Row: {
          batch_id: string
          confidence: string
          evidence_note: string | null
          locator: Json
          question_item_id: string
          source_answer: string | null
          source_path: string
          source_sha256: string
          warnings: Json
        }
        Insert: {
          batch_id: string
          confidence: string
          evidence_note?: string | null
          locator?: Json
          question_item_id: string
          source_answer?: string | null
          source_path: string
          source_sha256: string
          warnings?: Json
        }
        Update: {
          batch_id?: string
          confidence?: string
          evidence_note?: string | null
          locator?: Json
          question_item_id?: string
          source_answer?: string | null
          source_path?: string
          source_sha256?: string
          warnings?: Json
        }
        Relationships: [
          {
            foreignKeyName: "learning_question_sources_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "learning_question_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_question_sources_question_item_id_fkey"
            columns: ["question_item_id"]
            isOneToOne: true
            referencedRelation: "question_items"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_recommendation_reasons: {
        Row: {
          reason_code: string
          recommendation_id: string
        }
        Insert: {
          reason_code: string
          recommendation_id: string
        }
        Update: {
          reason_code?: string
          recommendation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_recommendation_reasons_recommendation_id_fkey"
            columns: ["recommendation_id"]
            isOneToOne: false
            referencedRelation: "grade9_learning_recommendations"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_recommendations: {
        Row: {
          activity_id: string
          calculation_version: string
          decided_at: string | null
          decided_by_profile_id: string | null
          decision_note: string | null
          expires_at: string
          id: string
          learner_copy: string
          proposed_at: string
          rationale_json: Json
          skill_id: string
          status: string
          student_id: string
        }
        Insert: {
          activity_id: string
          calculation_version?: string
          decided_at?: string | null
          decided_by_profile_id?: string | null
          decision_note?: string | null
          expires_at?: string
          id?: string
          learner_copy: string
          proposed_at?: string
          rationale_json?: Json
          skill_id: string
          status?: string
          student_id: string
        }
        Update: {
          activity_id?: string
          calculation_version?: string
          decided_at?: string | null
          decided_by_profile_id?: string | null
          decision_note?: string | null
          expires_at?: string
          id?: string
          learner_copy?: string
          proposed_at?: string
          rationale_json?: Json
          skill_id?: string
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_recommendations_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "learning_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_recommendations_decided_by_profile_id_fkey"
            columns: ["decided_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_recommendations_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_recommendations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_recommendations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_recommendations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_retention_check_events: {
        Row: {
          event_type: string
          id: string
          metadata: Json
          occurred_at: string
          retention_check_id: string
        }
        Insert: {
          event_type: string
          id?: string
          metadata?: Json
          occurred_at?: string
          retention_check_id: string
        }
        Update: {
          event_type?: string
          id?: string
          metadata?: Json
          occurred_at?: string
          retention_check_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_retention_check_events_retention_check_id_fkey"
            columns: ["retention_check_id"]
            isOneToOne: false
            referencedRelation: "learning_retention_checks"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_retention_checks: {
        Row: {
          activity_template_id: string | null
          completed_at: string | null
          created_at: string
          due_at: string
          id: string
          learning_attempt_id: string | null
          outcome: string | null
          rule_set_id: string
          skill_id: string
          source_mastery_evaluation_id: string
          stage: string
          status: string
          student_id: string
        }
        Insert: {
          activity_template_id?: string | null
          completed_at?: string | null
          created_at?: string
          due_at: string
          id?: string
          learning_attempt_id?: string | null
          outcome?: string | null
          rule_set_id: string
          skill_id: string
          source_mastery_evaluation_id: string
          stage: string
          status?: string
          student_id: string
        }
        Update: {
          activity_template_id?: string | null
          completed_at?: string | null
          created_at?: string
          due_at?: string
          id?: string
          learning_attempt_id?: string | null
          outcome?: string | null
          rule_set_id?: string
          skill_id?: string
          source_mastery_evaluation_id?: string
          stage?: string
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_retention_checks_activity_template_id_fkey"
            columns: ["activity_template_id"]
            isOneToOne: false
            referencedRelation: "learning_activity_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_retention_checks_learning_attempt_id_fkey"
            columns: ["learning_attempt_id"]
            isOneToOne: false
            referencedRelation: "learning_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_retention_checks_rule_set_id_fkey"
            columns: ["rule_set_id"]
            isOneToOne: false
            referencedRelation: "learning_retention_rule_sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_retention_checks_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_retention_checks_source_mastery_evaluation_id_fkey"
            columns: ["source_mastery_evaluation_id"]
            isOneToOne: false
            referencedRelation: "skill_mastery_evaluations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_retention_checks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_retention_checks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "learning_retention_checks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_retention_rule_sets: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          long_delay_days: number
          medium_delay_days: number
          short_delay_days: number
          version: number
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          long_delay_days: number
          medium_delay_days: number
          short_delay_days: number
          version: number
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          long_delay_days?: number
          medium_delay_days?: number
          short_delay_days?: number
          version?: number
        }
        Relationships: []
      }
      learning_skill_content: {
        Row: {
          common_misconception: string | null
          created_at: string
          created_by: string | null
          curriculum_skill_id: string
          explanation: string
          id: string
          learning_objective: string | null
          review_notes: string | null
          review_status: Database["public"]["Enums"]["question_review_status"]
          reviewed_at: string | null
          reviewed_by: string | null
          source_tier: Database["public"]["Enums"]["curriculum_source_tier"]
          title: string
          updated_at: string
          video_url: string | null
          worked_example: string
          worksheet_permission_note: string | null
          worksheet_url: string | null
        }
        Insert: {
          common_misconception?: string | null
          created_at?: string
          created_by?: string | null
          curriculum_skill_id: string
          explanation: string
          id?: string
          learning_objective?: string | null
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_tier?: Database["public"]["Enums"]["curriculum_source_tier"]
          title: string
          updated_at?: string
          video_url?: string | null
          worked_example: string
          worksheet_permission_note?: string | null
          worksheet_url?: string | null
        }
        Update: {
          common_misconception?: string | null
          created_at?: string
          created_by?: string | null
          curriculum_skill_id?: string
          explanation?: string
          id?: string
          learning_objective?: string | null
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_tier?: Database["public"]["Enums"]["curriculum_source_tier"]
          title?: string
          updated_at?: string
          video_url?: string | null
          worked_example?: string
          worksheet_permission_note?: string | null
          worksheet_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_skill_content_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_skill_content_curriculum_skill_id_fkey"
            columns: ["curriculum_skill_id"]
            isOneToOne: true
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_skill_content_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_skill_content_revisions: {
        Row: {
          change_note: string
          created_at: string
          id: string
          learning_skill_content_id: string
          revision_number: number
          snapshot: Json
        }
        Insert: {
          change_note: string
          created_at?: string
          id?: string
          learning_skill_content_id: string
          revision_number: number
          snapshot: Json
        }
        Update: {
          change_note?: string
          created_at?: string
          id?: string
          learning_skill_content_id?: string
          revision_number?: number
          snapshot?: Json
        }
        Relationships: [
          {
            foreignKeyName: "learning_skill_content_revisions_learning_skill_content_id_fkey"
            columns: ["learning_skill_content_id"]
            isOneToOne: false
            referencedRelation: "learning_skill_content"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_video_resource_skills: {
        Row: {
          curriculum_skill_id: string
          learning_video_resource_id: string
        }
        Insert: {
          curriculum_skill_id: string
          learning_video_resource_id: string
        }
        Update: {
          curriculum_skill_id?: string
          learning_video_resource_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_video_resource_skills_curriculum_skill_id_fkey"
            columns: ["curriculum_skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_video_resource_skills_learning_video_resource_id_fkey"
            columns: ["learning_video_resource_id"]
            isOneToOne: false
            referencedRelation: "learning_video_resources"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_video_resources: {
        Row: {
          availability_status: string
          availability_verified_at: string | null
          channel_name: string
          code: string
          created_at: string
          created_by: string | null
          description: string
          display_order: number
          duration_seconds: number | null
          id: string
          review_notes: string | null
          review_status: Database["public"]["Enums"]["question_review_status"]
          reviewed_at: string | null
          reviewed_by: string | null
          title: string
          updated_at: string
          youtube_video_id: string
        }
        Insert: {
          availability_status?: string
          availability_verified_at?: string | null
          channel_name: string
          code: string
          created_at?: string
          created_by?: string | null
          description: string
          display_order?: number
          duration_seconds?: number | null
          id?: string
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          title: string
          updated_at?: string
          youtube_video_id: string
        }
        Update: {
          availability_status?: string
          availability_verified_at?: string | null
          channel_name?: string
          code?: string
          created_at?: string
          created_by?: string | null
          description?: string
          display_order?: number
          duration_seconds?: number | null
          id?: string
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          title?: string
          updated_at?: string
          youtube_video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_video_resources_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_video_resources_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mastery_rule_sets: {
        Row: {
          code: string
          configuration: Json
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          valid_from: string
          valid_until: string | null
          version: number
        }
        Insert: {
          code: string
          configuration: Json
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          valid_from?: string
          valid_until?: string | null
          version: number
        }
        Update: {
          code?: string
          configuration?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          valid_from?: string
          valid_until?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "mastery_rule_sets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      misconceptions: {
        Row: {
          code: string
          created_at: string
          default_intervention_type:
            | Database["public"]["Enums"]["intervention_type"]
            | null
          description: string
          diagnostic_notes: string | null
          id: string
          is_active: boolean
          name: string
          skill_id: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          default_intervention_type?:
            | Database["public"]["Enums"]["intervention_type"]
            | null
          description: string
          diagnostic_notes?: string | null
          id?: string
          is_active?: boolean
          name: string
          skill_id: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          default_intervention_type?:
            | Database["public"]["Enums"]["intervention_type"]
            | null
          description?: string
          diagnostic_notes?: string | null
          id?: string
          is_active?: boolean
          name?: string
          skill_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "misconceptions_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      ngo_partners: {
        Row: {
          contact_email: string | null
          contact_person: string | null
          contact_phone: string | null
          created_at: string
          id: string
          location: string | null
          name: string
          notes: string | null
        }
        Insert: {
          contact_email?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          location?: string | null
          name: string
          notes?: string | null
        }
        Update: {
          contact_email?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          location?: string | null
          name?: string
          notes?: string | null
        }
        Relationships: []
      }
      notification_outbox_events: {
        Row: {
          attempt_count: number
          available_at: string
          cancellation_reason: string | null
          cancelled_at: string | null
          claim_token: string | null
          created_at: string
          dispatched_at: string | null
          event_key: string
          id: string
          last_error: string | null
          lease_expires_at: string | null
          payload_json: Json
          related_id: string | null
          related_type: string | null
          status: string
          student_id: string
          updated_at: string
        }
        Insert: {
          attempt_count?: number
          available_at?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          claim_token?: string | null
          created_at?: string
          dispatched_at?: string | null
          event_key: string
          id?: string
          last_error?: string | null
          lease_expires_at?: string | null
          payload_json: Json
          related_id?: string | null
          related_type?: string | null
          status?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          available_at?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          claim_token?: string | null
          created_at?: string
          dispatched_at?: string | null
          event_key?: string
          id?: string
          last_error?: string | null
          lease_expires_at?: string | null
          payload_json?: Json
          related_id?: string | null
          related_type?: string | null
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_outbox_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "notification_outbox_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "notification_outbox_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          id: string
          org_role: Database["public"]["Enums"]["org_member_role"]
          organization_id: string
          profile_id: string
          status: Database["public"]["Enums"]["record_status"]
        }
        Insert: {
          created_at?: string
          id?: string
          org_role: Database["public"]["Enums"]["org_member_role"]
          organization_id: string
          profile_id: string
          status?: Database["public"]["Enums"]["record_status"]
        }
        Update: {
          created_at?: string
          id?: string
          org_role?: Database["public"]["Enums"]["org_member_role"]
          organization_id?: string
          profile_id?: string
          status?: Database["public"]["Enums"]["record_status"]
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          contact_email: string | null
          contact_person: string | null
          contact_phone: string | null
          created_at: string
          id: string
          location: string | null
          name: string
          notes: string | null
          status: Database["public"]["Enums"]["record_status"]
          type: Database["public"]["Enums"]["organization_type"]
          updated_at: string
        }
        Insert: {
          contact_email?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          location?: string | null
          name: string
          notes?: string | null
          status?: Database["public"]["Enums"]["record_status"]
          type: Database["public"]["Enums"]["organization_type"]
          updated_at?: string
        }
        Update: {
          contact_email?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          location?: string | null
          name?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["record_status"]
          type?: Database["public"]["Enums"]["organization_type"]
          updated_at?: string
        }
        Relationships: []
      }
      pay_periods: {
        Row: {
          created_at: string
          id: string
          locked_at: string | null
          locked_by: string | null
          notes: string | null
          period_end_date: string
          period_start_date: string
          status: Database["public"]["Enums"]["pay_period_status"]
        }
        Insert: {
          created_at?: string
          id?: string
          locked_at?: string | null
          locked_by?: string | null
          notes?: string | null
          period_end_date: string
          period_start_date: string
          status?: Database["public"]["Enums"]["pay_period_status"]
        }
        Update: {
          created_at?: string
          id?: string
          locked_at?: string | null
          locked_by?: string | null
          notes?: string | null
          period_end_date?: string
          period_start_date?: string
          status?: Database["public"]["Enums"]["pay_period_status"]
        }
        Relationships: [
          {
            foreignKeyName: "pay_periods_locked_by_fkey"
            columns: ["locked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_receipts: {
        Row: {
          amount: number
          created_at: string
          id: string
          legacy: boolean
          payment_id: string
          received_on: string | null
          reversal_of: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          id: string
          legacy?: boolean
          payment_id: string
          received_on?: string | null
          reversal_of?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          legacy?: boolean
          payment_id?: string
          received_on?: string | null
          reversal_of?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_receipts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "finance_charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_receipts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_receipts_reversal_of_fkey"
            columns: ["reversal_of"]
            isOneToOne: true
            referencedRelation: "payment_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_receipts_reversal_of_fkey"
            columns: ["reversal_of"]
            isOneToOne: true
            referencedRelation: "student_invoice_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          billed_on: string | null
          due_date: string | null
          id: string
          notes: string | null
          paid_at: string | null
          payment_type: string
          recorded_on: string
          status: Database["public"]["Enums"]["payment_status"]
          student_id: string
          voided_on: string | null
        }
        Insert: {
          amount: number
          billed_on?: string | null
          due_date?: string | null
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_type: string
          recorded_on?: string
          status?: Database["public"]["Enums"]["payment_status"]
          student_id: string
          voided_on?: string | null
        }
        Update: {
          amount?: number
          billed_on?: string | null
          due_date?: string | null
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_type?: string
          recorded_on?: string
          status?: Database["public"]["Enums"]["payment_status"]
          student_id?: string
          voided_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_deletion_receipts: {
        Row: {
          auth_account_deleted: boolean
          completed_at: string
          db_erasure_counts: Json
          financial_hold: boolean
          id: string
          manifest_version: string
          request_id: string
          storage_files_removed: number
        }
        Insert: {
          auth_account_deleted: boolean
          completed_at?: string
          db_erasure_counts?: Json
          financial_hold: boolean
          id?: string
          manifest_version: string
          request_id: string
          storage_files_removed?: number
        }
        Update: {
          auth_account_deleted?: boolean
          completed_at?: string
          db_erasure_counts?: Json
          financial_hold?: boolean
          id?: string
          manifest_version?: string
          request_id?: string
          storage_files_removed?: number
        }
        Relationships: [
          {
            foreignKeyName: "privacy_deletion_receipts_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "privacy_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_requests: {
        Row: {
          created_at: string
          id: string
          last_error: string | null
          notes: string | null
          processing_claim_token: string | null
          processing_completed_at: string | null
          processing_lease_expires_at: string | null
          processing_started_at: string | null
          processing_state: string
          processing_subject_auth_user_id: string | null
          request_type: Database["public"]["Enums"]["privacy_request_type"]
          requested_by: string | null
          result: Json
          status: Database["public"]["Enums"]["record_status"]
          storage_files_expected: number
          storage_files_removed: number
          subject_profile_id: string | null
          subject_student_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_error?: string | null
          notes?: string | null
          processing_claim_token?: string | null
          processing_completed_at?: string | null
          processing_lease_expires_at?: string | null
          processing_started_at?: string | null
          processing_state?: string
          processing_subject_auth_user_id?: string | null
          request_type: Database["public"]["Enums"]["privacy_request_type"]
          requested_by?: string | null
          result?: Json
          status?: Database["public"]["Enums"]["record_status"]
          storage_files_expected?: number
          storage_files_removed?: number
          subject_profile_id?: string | null
          subject_student_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          last_error?: string | null
          notes?: string | null
          processing_claim_token?: string | null
          processing_completed_at?: string | null
          processing_lease_expires_at?: string | null
          processing_started_at?: string | null
          processing_state?: string
          processing_subject_auth_user_id?: string | null
          request_type?: Database["public"]["Enums"]["privacy_request_type"]
          requested_by?: string | null
          result?: Json
          status?: Database["public"]["Enums"]["record_status"]
          storage_files_expected?: number
          storage_files_removed?: number
          subject_profile_id?: string | null
          subject_student_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_requests_subject_profile_id_fkey"
            columns: ["subject_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_requests_subject_student_id_fkey"
            columns: ["subject_student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "privacy_requests_subject_student_id_fkey"
            columns: ["subject_student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "privacy_requests_subject_student_id_fkey"
            columns: ["subject_student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_identities: {
        Row: {
          account_status: string
          auth_user_id: string
          profile_id: string
          role: Database["public"]["Enums"]["user_role"]
        }
        Insert: {
          account_status?: string
          auth_user_id: string
          profile_id: string
          role: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          account_status?: string
          auth_user_id?: string
          profile_id?: string
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: [
          {
            foreignKeyName: "profile_identities_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: string
          auth_user_id: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        Insert: {
          account_status?: string
          auth_user_id?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          phone?: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          account_status?: string
          auth_user_id?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      qualifying_assignment_mastery_evidence: {
        Row: {
          achievement: number
          assignment_submission_id: string
          created_at: string
          evidence_basis: string
          id: string
          independent_evidence_count: number
          is_mathematical_reasoning_evidence: boolean
          qualification_rationale: string
          qualified_at: string
          qualified_by: string
          skill_id: string
          source_snapshot: Json
          student_id: string
          topic_mastery_policy_id: string
        }
        Insert: {
          achievement: number
          assignment_submission_id: string
          created_at?: string
          evidence_basis?: string
          id?: string
          independent_evidence_count?: number
          is_mathematical_reasoning_evidence?: boolean
          qualification_rationale: string
          qualified_at?: string
          qualified_by: string
          skill_id: string
          source_snapshot?: Json
          student_id: string
          topic_mastery_policy_id: string
        }
        Update: {
          achievement?: number
          assignment_submission_id?: string
          created_at?: string
          evidence_basis?: string
          id?: string
          independent_evidence_count?: number
          is_mathematical_reasoning_evidence?: boolean
          qualification_rationale?: string
          qualified_at?: string
          qualified_by?: string
          skill_id?: string
          source_snapshot?: Json
          student_id?: string
          topic_mastery_policy_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qualifying_assignment_mastery_evi_assignment_submission_id_fkey"
            columns: ["assignment_submission_id"]
            isOneToOne: false
            referencedRelation: "assignment_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualifying_assignment_mastery_evid_topic_mastery_policy_id_fkey"
            columns: ["topic_mastery_policy_id"]
            isOneToOne: false
            referencedRelation: "topic_mastery_policies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualifying_assignment_mastery_evidence_qualified_by_fkey"
            columns: ["qualified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualifying_assignment_mastery_evidence_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualifying_assignment_mastery_evidence_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "qualifying_assignment_mastery_evidence_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "qualifying_assignment_mastery_evidence_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      question_hints: {
        Row: {
          created_at: string
          hint_level: number
          id: string
          prompt: string
          question_version_id: string
        }
        Insert: {
          created_at?: string
          hint_level: number
          id?: string
          prompt: string
          question_version_id: string
        }
        Update: {
          created_at?: string
          hint_level?: number
          id?: string
          prompt?: string
          question_version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_hints_question_version_id_fkey"
            columns: ["question_version_id"]
            isOneToOne: false
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      question_items: {
        Row: {
          created_at: string
          created_by: string | null
          curriculum_version_id: string
          id: string
          item_code: string
          retired_at: string | null
          retired_by: string | null
          source_notes: string | null
          source_tier: Database["public"]["Enums"]["curriculum_source_tier"]
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          curriculum_version_id: string
          id?: string
          item_code: string
          retired_at?: string | null
          retired_by?: string | null
          source_notes?: string | null
          source_tier?: Database["public"]["Enums"]["curriculum_source_tier"]
        }
        Update: {
          created_at?: string
          created_by?: string | null
          curriculum_version_id?: string
          id?: string
          item_code?: string
          retired_at?: string | null
          retired_by?: string | null
          source_notes?: string | null
          source_tier?: Database["public"]["Enums"]["curriculum_source_tier"]
        }
        Relationships: [
          {
            foreignKeyName: "question_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_items_curriculum_version_id_fkey"
            columns: ["curriculum_version_id"]
            isOneToOne: false
            referencedRelation: "curriculum_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_items_retired_by_fkey"
            columns: ["retired_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      question_review_events: {
        Row: {
          action: string
          created_at: string
          from_status: Database["public"]["Enums"]["question_review_status"]
          id: string
          question_version_id: string
          review_notes: string | null
          reviewer_id: string | null
          to_status: Database["public"]["Enums"]["question_review_status"]
        }
        Insert: {
          action: string
          created_at?: string
          from_status: Database["public"]["Enums"]["question_review_status"]
          id?: string
          question_version_id: string
          review_notes?: string | null
          reviewer_id?: string | null
          to_status: Database["public"]["Enums"]["question_review_status"]
        }
        Update: {
          action?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["question_review_status"]
          id?: string
          question_version_id?: string
          review_notes?: string | null
          reviewer_id?: string | null
          to_status?: Database["public"]["Enums"]["question_review_status"]
        }
        Relationships: [
          {
            foreignKeyName: "question_review_events_question_version_id_fkey"
            columns: ["question_version_id"]
            isOneToOne: false
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_review_events_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      question_version_misconceptions: {
        Row: {
          misconception_id: string
          question_version_id: string
        }
        Insert: {
          misconception_id: string
          question_version_id: string
        }
        Update: {
          misconception_id?: string
          question_version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_version_misconceptions_misconception_id_fkey"
            columns: ["misconception_id"]
            isOneToOne: false
            referencedRelation: "misconceptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_version_misconceptions_question_version_id_fkey"
            columns: ["question_version_id"]
            isOneToOne: false
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      question_version_skill_links: {
        Row: {
          question_version_id: string
          relationship_type: string
          skill_id: string
        }
        Insert: {
          question_version_id: string
          relationship_type: string
          skill_id: string
        }
        Update: {
          question_version_id?: string
          relationship_type?: string
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_version_skill_links_question_version_id_fkey"
            columns: ["question_version_id"]
            isOneToOne: false
            referencedRelation: "question_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_version_skill_links_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      question_versions: {
        Row: {
          activity_type: Database["public"]["Enums"]["question_activity_type"]
          answer_config: Json
          calculator_policy: Database["public"]["Enums"]["calculator_policy"]
          cognitive_level: Database["public"]["Enums"]["caps_cognitive_level"]
          created_at: string
          created_by: string | null
          difficulty: number | null
          id: string
          marks: number
          material_change_note: string | null
          prompt: string
          question_item_id: string
          reasoning_classification: string
          representation: Database["public"]["Enums"]["math_representation"]
          review_notes: string | null
          review_status: Database["public"]["Enums"]["question_review_status"]
          reviewed_at: string | null
          reviewed_by: string | null
          solution: string | null
          version_number: number
        }
        Insert: {
          activity_type: Database["public"]["Enums"]["question_activity_type"]
          answer_config?: Json
          calculator_policy?: Database["public"]["Enums"]["calculator_policy"]
          cognitive_level: Database["public"]["Enums"]["caps_cognitive_level"]
          created_at?: string
          created_by?: string | null
          difficulty?: number | null
          id?: string
          marks: number
          material_change_note?: string | null
          prompt: string
          question_item_id: string
          reasoning_classification?: string
          representation: Database["public"]["Enums"]["math_representation"]
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          solution?: string | null
          version_number: number
        }
        Update: {
          activity_type?: Database["public"]["Enums"]["question_activity_type"]
          answer_config?: Json
          calculator_policy?: Database["public"]["Enums"]["calculator_policy"]
          cognitive_level?: Database["public"]["Enums"]["caps_cognitive_level"]
          created_at?: string
          created_by?: string | null
          difficulty?: number | null
          id?: string
          marks?: number
          material_change_note?: string | null
          prompt?: string
          question_item_id?: string
          reasoning_classification?: string
          representation?: Database["public"]["Enums"]["math_representation"]
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          solution?: string | null
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "question_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_versions_question_item_id_fkey"
            columns: ["question_item_id"]
            isOneToOne: false
            referencedRelation: "question_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_versions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_decisions: {
        Row: {
          activity_id: string | null
          decided_at: string
          decided_by_profile_id: string
          decision: string
          id: string
          note: string | null
          recommendation_id: string
        }
        Insert: {
          activity_id?: string | null
          decided_at?: string
          decided_by_profile_id: string
          decision: string
          id?: string
          note?: string | null
          recommendation_id: string
        }
        Update: {
          activity_id?: string | null
          decided_at?: string
          decided_by_profile_id?: string
          decision?: string
          id?: string
          note?: string | null
          recommendation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendation_decisions_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "learning_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendation_decisions_decided_by_profile_id_fkey"
            columns: ["decided_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendation_decisions_recommendation_id_fkey"
            columns: ["recommendation_id"]
            isOneToOne: false
            referencedRelation: "learning_recommendations"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_rule_sets: {
        Row: {
          code: string
          configuration: Json
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          version: number
        }
        Insert: {
          code: string
          configuration: Json
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          version: number
        }
        Update: {
          code?: string
          configuration?: Json
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "recommendation_rule_sets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      session_history: {
        Row: {
          after_json: Json | null
          before_json: Json | null
          change_type: string
          changed_by_profile_id: string | null
          created_at: string
          id: string
          session_id: string
        }
        Insert: {
          after_json?: Json | null
          before_json?: Json | null
          change_type: string
          changed_by_profile_id?: string | null
          created_at?: string
          id?: string
          session_id: string
        }
        Update: {
          after_json?: Json | null
          before_json?: Json | null
          change_type?: string
          changed_by_profile_id?: string | null
          created_at?: string
          id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_history_changed_by_profile_id_fkey"
            columns: ["changed_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_history_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "invoice_billable_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_history_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_history_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "tutoring_calendar_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_participants: {
        Row: {
          allocation_id: string
          attendance_status: string | null
          attended_minutes: number | null
          created_at: string
          id: string
          lesson_notes: string | null
          session_id: string
          student_id: string
          updated_at: string
        }
        Insert: {
          allocation_id: string
          attendance_status?: string | null
          attended_minutes?: number | null
          created_at?: string
          id?: string
          lesson_notes?: string | null
          session_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          allocation_id?: string
          attendance_status?: string | null
          attended_minutes?: number | null
          created_at?: string
          id?: string
          lesson_notes?: string | null
          session_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_participants_allocation_id_fkey"
            columns: ["allocation_id"]
            isOneToOne: false
            referencedRelation: "tutor_student_allocations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "invoice_billable_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "tutoring_calendar_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_participants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "session_participants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "session_participants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          class_id: string | null
          completed_at: string | null
          created_at: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string | null
          id: string
          learner_struggles: string | null
          location: string | null
          max_participants: number
          mode: string
          notes: string | null
          organization_id: string
          payout_override: boolean
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string
          series_id: string | null
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string
          tutor_private_notes: string | null
          tutor_student_allocation_id: string
        }
        Insert: {
          actual_duration_minutes?: number | null
          actual_end_time?: string | null
          actual_start_time?: string | null
          approved_at?: string | null
          approved_by?: string | null
          attendance_status?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          class_id?: string | null
          completed_at?: string | null
          created_at?: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned?: string | null
          id?: string
          learner_struggles?: string | null
          location?: string | null
          max_participants?: number
          mode: string
          notes?: string | null
          organization_id: string
          payout_override?: boolean
          report_review_note?: string | null
          rescheduled_at?: string | null
          scheduling_status?: string
          series_id?: string | null
          session_type?: string
          start_time: string
          status?: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary?: string | null
          submitted_at?: string | null
          sync_key?: string | null
          topics_covered?: string | null
          tutor_id: string
          tutor_private_notes?: string | null
          tutor_student_allocation_id: string
        }
        Update: {
          actual_duration_minutes?: number | null
          actual_end_time?: string | null
          actual_start_time?: string | null
          approved_at?: string | null
          approved_by?: string | null
          attendance_status?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          class_id?: string | null
          completed_at?: string | null
          created_at?: string
          date?: string
          duration_minutes?: number
          end_time?: string
          homework_assigned?: string | null
          id?: string
          learner_struggles?: string | null
          location?: string | null
          max_participants?: number
          mode?: string
          notes?: string | null
          organization_id?: string
          payout_override?: boolean
          report_review_note?: string | null
          rescheduled_at?: string | null
          scheduling_status?: string
          series_id?: string | null
          session_type?: string
          start_time?: string
          status?: Database["public"]["Enums"]["session_status"]
          student_id?: string
          student_summary?: string | null
          submitted_at?: string | null
          sync_key?: string | null
          topics_covered?: string | null
          tutor_id?: string
          tutor_private_notes?: string | null
          tutor_student_allocation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "tutoring_session_series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "sessions_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_tutor_student_allocation_id_fkey"
            columns: ["tutor_student_allocation_id"]
            isOneToOne: false
            referencedRelation: "tutor_student_allocations"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_cognitive_levels: {
        Row: {
          cognitive_level: Database["public"]["Enums"]["caps_cognitive_level"]
          skill_id: string
        }
        Insert: {
          cognitive_level: Database["public"]["Enums"]["caps_cognitive_level"]
          skill_id: string
        }
        Update: {
          cognitive_level?: Database["public"]["Enums"]["caps_cognitive_level"]
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "skill_cognitive_levels_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_mastery_evaluation_evidence: {
        Row: {
          id: string
          learner_misconception_id: string | null
          learning_attempt_skill_evidence_id: string | null
          mastery_evaluation_id: string
        }
        Insert: {
          id?: string
          learner_misconception_id?: string | null
          learning_attempt_skill_evidence_id?: string | null
          mastery_evaluation_id: string
        }
        Update: {
          id?: string
          learner_misconception_id?: string | null
          learning_attempt_skill_evidence_id?: string | null
          mastery_evaluation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "skill_mastery_evaluation_evid_learning_attempt_skill_evide_fkey"
            columns: ["learning_attempt_skill_evidence_id"]
            isOneToOne: false
            referencedRelation: "learning_attempt_skill_evidence"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skill_mastery_evaluation_evidence_learner_misconception_id_fkey"
            columns: ["learner_misconception_id"]
            isOneToOne: false
            referencedRelation: "learner_misconceptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skill_mastery_evaluation_evidence_mastery_evaluation_id_fkey"
            columns: ["mastery_evaluation_id"]
            isOneToOne: false
            referencedRelation: "skill_mastery_evaluations"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_mastery_evaluations: {
        Row: {
          automatic_evidence_fingerprint: string | null
          created_at: string
          determined_at: string
          determined_by: string | null
          id: string
          reason: string
          reason_codes: string[]
          rule_set_id: string
          skill_id: string
          state: Database["public"]["Enums"]["mastery_state"]
          student_id: string
        }
        Insert: {
          automatic_evidence_fingerprint?: string | null
          created_at?: string
          determined_at?: string
          determined_by?: string | null
          id?: string
          reason: string
          reason_codes?: string[]
          rule_set_id: string
          skill_id: string
          state: Database["public"]["Enums"]["mastery_state"]
          student_id: string
        }
        Update: {
          automatic_evidence_fingerprint?: string | null
          created_at?: string
          determined_at?: string
          determined_by?: string | null
          id?: string
          reason?: string
          reason_codes?: string[]
          rule_set_id?: string
          skill_id?: string
          state?: Database["public"]["Enums"]["mastery_state"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "skill_mastery_evaluations_determined_by_fkey"
            columns: ["determined_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skill_mastery_evaluations_rule_set_id_fkey"
            columns: ["rule_set_id"]
            isOneToOne: false
            referencedRelation: "mastery_rule_sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skill_mastery_evaluations_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skill_mastery_evaluations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "skill_mastery_evaluations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "skill_mastery_evaluations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_prerequisites: {
        Row: {
          created_at: string
          prerequisite_skill_id: string
          skill_id: string
          strength: number
        }
        Insert: {
          created_at?: string
          prerequisite_skill_id: string
          skill_id: string
          strength?: number
        }
        Update: {
          created_at?: string
          prerequisite_skill_id?: string
          skill_id?: string
          strength?: number
        }
        Relationships: [
          {
            foreignKeyName: "skill_prerequisites_prerequisite_skill_id_fkey"
            columns: ["prerequisite_skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skill_prerequisites_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_representations: {
        Row: {
          representation: Database["public"]["Enums"]["math_representation"]
          skill_id: string
        }
        Insert: {
          representation: Database["public"]["Enums"]["math_representation"]
          skill_id: string
        }
        Update: {
          representation?: Database["public"]["Enums"]["math_representation"]
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "skill_representations_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      student_career_profiles: {
        Row: {
          aps_target: number | null
          created_at: string
          id: string
          interests_json: Json
          preferred_subjects_json: Json
          saved_careers_json: Json
          student_id: string
          target_careers_json: Json
          updated_at: string
        }
        Insert: {
          aps_target?: number | null
          created_at?: string
          id?: string
          interests_json?: Json
          preferred_subjects_json?: Json
          saved_careers_json?: Json
          student_id: string
          target_careers_json?: Json
          updated_at?: string
        }
        Update: {
          aps_target?: number | null
          created_at?: string
          id?: string
          interests_json?: Json
          preferred_subjects_json?: Json
          saved_careers_json?: Json
          student_id?: string
          target_careers_json?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_career_profiles_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_career_profiles_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_career_profiles_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_exam_events: {
        Row: {
          created_at: string
          created_by: string | null
          exam_date: string
          id: string
          organization_id: string
          student_id: string
          subject: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          exam_date: string
          id?: string
          organization_id: string
          student_id: string
          subject: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          exam_date?: string
          id?: string
          organization_id?: string
          student_id?: string
          subject?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_exam_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_exam_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_exam_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_exam_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_exam_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_guardians: {
        Row: {
          can_receive_operational_notices: boolean | null
          can_receive_reports: boolean
          can_receive_sensitive_notices: boolean
          created_at: string
          guardian_id: string
          id: string
          is_billing_recipient: boolean
          is_primary: boolean
          relationship_type: string
          status: Database["public"]["Enums"]["record_status"]
          student_id: string
          updated_at: string
        }
        Insert: {
          can_receive_operational_notices?: boolean | null
          can_receive_reports?: boolean
          can_receive_sensitive_notices?: boolean
          created_at?: string
          guardian_id: string
          id?: string
          is_billing_recipient?: boolean
          is_primary?: boolean
          relationship_type?: string
          status?: Database["public"]["Enums"]["record_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          can_receive_operational_notices?: boolean | null
          can_receive_reports?: boolean
          can_receive_sensitive_notices?: boolean
          created_at?: string
          guardian_id?: string
          id?: string
          is_billing_recipient?: boolean
          is_primary?: boolean
          relationship_type?: string
          status?: Database["public"]["Enums"]["record_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_guardians_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["billing_guardian_id"]
          },
          {
            foreignKeyName: "student_guardians_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["guardian_id"]
          },
          {
            foreignKeyName: "student_guardians_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_guardians_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["billing_guardian_id"]
          },
          {
            foreignKeyName: "student_guardians_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_guardians_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_guardians_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_invoice_lines: {
        Row: {
          amount: number | null
          description: string
          group_approved_minutes: number | null
          group_price_id: string | null
          group_rate_applied: boolean
          invoice_id: string
          minutes: number | null
          position: number
          quantity: number
          session_date: string | null
          session_id: string | null
          unit_price: number
        }
        Insert: {
          amount?: number | null
          description: string
          group_approved_minutes?: number | null
          group_price_id?: string | null
          group_rate_applied?: boolean
          invoice_id: string
          minutes?: number | null
          position: number
          quantity: number
          session_date?: string | null
          session_id?: string | null
          unit_price: number
        }
        Update: {
          amount?: number | null
          description?: string
          group_approved_minutes?: number | null
          group_price_id?: string | null
          group_rate_applied?: boolean
          invoice_id?: string
          minutes?: number | null
          position?: number
          quantity?: number
          session_date?: string | null
          session_id?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "student_invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "student_invoice_receipts"
            referencedColumns: ["invoice_id"]
          },
          {
            foreignKeyName: "student_invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "student_invoice_register"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "student_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_invoice_lines_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "invoice_billable_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_invoice_lines_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_invoice_lines_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "tutoring_calendar_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      student_invoice_session_claims: {
        Row: {
          invoice_id: string
          legacy_group_claim: boolean
          session_id: string
          student_id: string
        }
        Insert: {
          invoice_id: string
          legacy_group_claim?: boolean
          session_id: string
          student_id: string
        }
        Update: {
          invoice_id?: string
          legacy_group_claim?: boolean
          session_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_invoice_session_claims_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "invoice_billable_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_invoice_session_claims_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_invoice_session_claims_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "tutoring_calendar_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      student_invoices: {
        Row: {
          created_at: string
          discount: number
          due_on: string
          id: string
          invoice_number: string | null
          issued_on: string | null
          issuer: Json | null
          payment_id: string | null
          revision: number
          state: string
          student_id: string
          subtotal: number
          total: number | null
          updated_at: string
          voided_at: string | null
        }
        Insert: {
          created_at?: string
          discount?: number
          due_on: string
          id: string
          invoice_number?: string | null
          issued_on?: string | null
          issuer?: Json | null
          payment_id?: string | null
          revision?: number
          state?: string
          student_id: string
          subtotal?: number
          total?: number | null
          updated_at?: string
          voided_at?: string | null
        }
        Update: {
          created_at?: string
          discount?: number
          due_on?: string
          id?: string
          invoice_number?: string | null
          issued_on?: string | null
          issuer?: Json | null
          payment_id?: string | null
          revision?: number
          state?: string
          student_id?: string
          subtotal?: number
          total?: number | null
          updated_at?: string
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_invoices_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "finance_charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_invoices_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_learning_journey_context: {
        Row: {
          focus_skill_id: string | null
          origin_topic_id: string | null
          selected_topic_id: string | null
          student_id: string
          updated_at: string
        }
        Insert: {
          focus_skill_id?: string | null
          origin_topic_id?: string | null
          selected_topic_id?: string | null
          student_id: string
          updated_at?: string
        }
        Update: {
          focus_skill_id?: string | null
          origin_topic_id?: string | null
          selected_topic_id?: string | null
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_learning_journey_context_focus_skill_id_fkey"
            columns: ["focus_skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_learning_journey_context_origin_topic_id_fkey"
            columns: ["origin_topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_learning_journey_context_selected_topic_id_fkey"
            columns: ["selected_topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_learning_journey_context_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_learning_journey_context_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_learning_journey_context_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_notifications: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          dedupe_key: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          is_read: boolean
          link: string | null
          metadata_json: Json
          outbox_event_id: string | null
          read_at: string | null
          student_id: string
          title: string
          type: string
          updated_at: string
        }
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          dedupe_key?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          link?: string | null
          metadata_json?: Json
          outbox_event_id?: string | null
          read_at?: string | null
          student_id: string
          title: string
          type: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          dedupe_key?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          link?: string | null
          metadata_json?: Json
          outbox_event_id?: string | null
          read_at?: string | null
          student_id?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_notifications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_notifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_notifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_notifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_progress: {
        Row: {
          assignment_submission_id: string | null
          cognitive_level: string | null
          id: string
          recorded_at: string
          score: number
          source_submission_id: string | null
          student_id: string
          subject_id: string | null
          topic: string
        }
        Insert: {
          assignment_submission_id?: string | null
          cognitive_level?: string | null
          id?: string
          recorded_at?: string
          score: number
          source_submission_id?: string | null
          student_id: string
          subject_id?: string | null
          topic: string
        }
        Update: {
          assignment_submission_id?: string | null
          cognitive_level?: string | null
          id?: string
          recorded_at?: string
          score?: number
          source_submission_id?: string | null
          student_id?: string
          subject_id?: string | null
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_progress_assignment_submission_id_fkey"
            columns: ["assignment_submission_id"]
            isOneToOne: false
            referencedRelation: "assignment_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_progress_source_submission_fkey"
            columns: ["source_submission_id"]
            isOneToOne: false
            referencedRelation: "assignment_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_progress_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      student_progress_reports: {
        Row: {
          created_at: string
          created_by: string | null
          gaps_json: Json
          guardian_visible: boolean
          id: string
          lessons_json: Json
          metrics_json: Json
          objectives_json: Json
          organization_id: string
          pdf_storage_path: string | null
          period_end: string
          period_label: string
          period_start: string
          published_at: string | null
          recommended_actions: string | null
          report_number: string
          results_json: Json
          status: string
          student_id: string
          subjects_json: Json
          summary_comment: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          gaps_json?: Json
          guardian_visible?: boolean
          id?: string
          lessons_json?: Json
          metrics_json?: Json
          objectives_json?: Json
          organization_id: string
          pdf_storage_path?: string | null
          period_end: string
          period_label: string
          period_start: string
          published_at?: string | null
          recommended_actions?: string | null
          report_number: string
          results_json?: Json
          status?: string
          student_id: string
          subjects_json?: Json
          summary_comment?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          gaps_json?: Json
          guardian_visible?: boolean
          id?: string
          lessons_json?: Json
          metrics_json?: Json
          objectives_json?: Json
          organization_id?: string
          pdf_storage_path?: string | null
          period_end?: string
          period_label?: string
          period_start?: string
          published_at?: string | null
          recommended_actions?: string | null
          report_number?: string
          results_json?: Json
          status?: string
          student_id?: string
          subjects_json?: Json
          summary_comment?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_progress_reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_progress_reports_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_progress_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_progress_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_progress_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_score_snapshots: {
        Row: {
          created_at: string
          id: string
          metrics_json: Json
          momentum_score: number
          organization_id: string
          reasons_json: Json
          recommended_actions_json: Json
          risk_score: number
          score_date: string
          student_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          metrics_json?: Json
          momentum_score: number
          organization_id: string
          reasons_json?: Json
          recommended_actions_json?: Json
          risk_score: number
          score_date: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metrics_json?: Json
          momentum_score?: number
          organization_id?: string
          reasons_json?: Json
          recommended_actions_json?: Json
          risk_score?: number
          score_date?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_score_snapshots_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_score_snapshots_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_score_snapshots_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_score_snapshots_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          archived_at: string | null
          created_at: string
          default_hourly_rate: number | null
          enrolment_notes: string | null
          grade: string | null
          id: string
          ngo_partner_id: string | null
          organization_id: string
          parent_contact: string | null
          parent_name: string | null
          payment_arrangement: string
          payment_arrangement_notes: string | null
          profile_id: string
          school: string | null
          status: Database["public"]["Enums"]["record_status"]
          subjects: string[]
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          default_hourly_rate?: number | null
          enrolment_notes?: string | null
          grade?: string | null
          id?: string
          ngo_partner_id?: string | null
          organization_id: string
          parent_contact?: string | null
          parent_name?: string | null
          payment_arrangement?: string
          payment_arrangement_notes?: string | null
          profile_id: string
          school?: string | null
          status?: Database["public"]["Enums"]["record_status"]
          subjects?: string[]
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          default_hourly_rate?: number | null
          enrolment_notes?: string | null
          grade?: string | null
          id?: string
          ngo_partner_id?: string | null
          organization_id?: string
          parent_contact?: string | null
          parent_name?: string | null
          payment_arrangement?: string
          payment_arrangement_notes?: string | null
          profile_id?: string
          school?: string | null
          status?: Database["public"]["Enums"]["record_status"]
          subjects?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "students_ngo_partner_id_fkey"
            columns: ["ngo_partner_id"]
            isOneToOne: false
            referencedRelation: "ngo_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          curriculum: string | null
          grade: string | null
          id: string
          name: string
        }
        Insert: {
          curriculum?: string | null
          grade?: string | null
          id?: string
          name: string
        }
        Update: {
          curriculum?: string | null
          grade?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      topic_mastery_evaluation_evidence: {
        Row: {
          created_at: string
          id: string
          learning_assessment_session_question_result_id: string | null
          qualifying_assignment_mastery_evidence_id: string | null
          topic_mastery_evaluation_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          learning_assessment_session_question_result_id?: string | null
          qualifying_assignment_mastery_evidence_id?: string | null
          topic_mastery_evaluation_id: string
        }
        Update: {
          created_at?: string
          id?: string
          learning_assessment_session_question_result_id?: string | null
          qualifying_assignment_mastery_evidence_id?: string | null
          topic_mastery_evaluation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_mastery_evaluation_evid_learning_assessment_session__fkey"
            columns: ["learning_assessment_session_question_result_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_session_question_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_mastery_evaluation_evid_qualifying_assignment_master_fkey"
            columns: ["qualifying_assignment_mastery_evidence_id"]
            isOneToOne: false
            referencedRelation: "qualifying_assignment_mastery_evidence"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_mastery_evaluation_evide_topic_mastery_evaluation_id_fkey"
            columns: ["topic_mastery_evaluation_id"]
            isOneToOne: false
            referencedRelation: "topic_mastery_evaluations"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_mastery_evaluation_skill_evidence: {
        Row: {
          achievement: number | null
          assignment_equivalent_correct_count: number
          assignment_evidence_count: number
          evidence_provenance: Json
          evidence_state: string
          formal_correct_count: number
          formal_question_count: number
          id: string
          is_critical: boolean
          skill_id: string
          topic_mastery_evaluation_id: string
          total_independent_evidence_count: number
        }
        Insert: {
          achievement?: number | null
          assignment_equivalent_correct_count?: number
          assignment_evidence_count?: number
          evidence_provenance?: Json
          evidence_state: string
          formal_correct_count: number
          formal_question_count: number
          id?: string
          is_critical: boolean
          skill_id: string
          topic_mastery_evaluation_id: string
          total_independent_evidence_count?: number
        }
        Update: {
          achievement?: number | null
          assignment_equivalent_correct_count?: number
          assignment_evidence_count?: number
          evidence_provenance?: Json
          evidence_state?: string
          formal_correct_count?: number
          formal_question_count?: number
          id?: string
          is_critical?: boolean
          skill_id?: string
          topic_mastery_evaluation_id?: string
          total_independent_evidence_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "topic_mastery_evaluation_skill_evidence_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_mastery_evaluation_skill_topic_mastery_evaluation_id_fkey"
            columns: ["topic_mastery_evaluation_id"]
            isOneToOne: false
            referencedRelation: "topic_mastery_evaluations"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_mastery_evaluations: {
        Row: {
          assessment_session_id: string | null
          assessment_type: string | null
          created_at: string
          critical_skill_coverage: number | null
          curriculum_topic_id: string
          curriculum_version_id: string
          determined_at: string
          evaluation_algorithm_version: string
          id: string
          overall_achievement: number | null
          policy_version: number
          reason_codes: string[]
          reasoning_achievement: number | null
          reasoning_evidence_count: number
          status: string
          student_id: string
          topic_mastery_policy_id: string
        }
        Insert: {
          assessment_session_id?: string | null
          assessment_type?: string | null
          created_at?: string
          critical_skill_coverage?: number | null
          curriculum_topic_id: string
          curriculum_version_id: string
          determined_at?: string
          evaluation_algorithm_version?: string
          id?: string
          overall_achievement?: number | null
          policy_version: number
          reason_codes?: string[]
          reasoning_achievement?: number | null
          reasoning_evidence_count?: number
          status: string
          student_id: string
          topic_mastery_policy_id: string
        }
        Update: {
          assessment_session_id?: string | null
          assessment_type?: string | null
          created_at?: string
          critical_skill_coverage?: number | null
          curriculum_topic_id?: string
          curriculum_version_id?: string
          determined_at?: string
          evaluation_algorithm_version?: string
          id?: string
          overall_achievement?: number | null
          policy_version?: number
          reason_codes?: string[]
          reasoning_achievement?: number | null
          reasoning_evidence_count?: number
          status?: string
          student_id?: string
          topic_mastery_policy_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_mastery_evaluations_assessment_session_id_fkey"
            columns: ["assessment_session_id"]
            isOneToOne: false
            referencedRelation: "learning_assessment_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_mastery_evaluations_curriculum_topic_id_fkey"
            columns: ["curriculum_topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_mastery_evaluations_curriculum_version_id_fkey"
            columns: ["curriculum_version_id"]
            isOneToOne: false
            referencedRelation: "curriculum_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_mastery_evaluations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "topic_mastery_evaluations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "topic_mastery_evaluations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_mastery_evaluations_topic_mastery_policy_id_fkey"
            columns: ["topic_mastery_policy_id"]
            isOneToOne: false
            referencedRelation: "topic_mastery_policies"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_mastery_policies: {
        Row: {
          allow_qualifying_assignment_evidence: boolean
          assignment_evidence_combination_version: string
          assignment_evidence_maximum_question_equivalents: number
          code: string
          created_at: string
          created_by: string | null
          critical_skill_achievement_threshold: number
          critical_skill_coverage_threshold: number
          curriculum_topic_id: string
          formal_scored_attempts_per_question: number
          id: string
          minimum_questions_per_critical_skill: number
          minimum_reasoning_achievement_threshold: number
          minimum_reasoning_evidence_count: number
          name: string
          overall_achievement_threshold: number
          practice_attempts_per_question: number
          qualifying_assignment_minimum_achievement: number
          requires_mastery_challenge: boolean
          review_notes: string | null
          review_status: Database["public"]["Enums"]["question_review_status"]
          reviewed_at: string | null
          reviewed_by: string | null
          strong_baseline_threshold: number
          updated_at: string
          version: number
        }
        Insert: {
          allow_qualifying_assignment_evidence?: boolean
          assignment_evidence_combination_version?: string
          assignment_evidence_maximum_question_equivalents?: number
          code: string
          created_at?: string
          created_by?: string | null
          critical_skill_achievement_threshold?: number
          critical_skill_coverage_threshold: number
          curriculum_topic_id: string
          formal_scored_attempts_per_question?: number
          id?: string
          minimum_questions_per_critical_skill?: number
          minimum_reasoning_achievement_threshold: number
          minimum_reasoning_evidence_count: number
          name: string
          overall_achievement_threshold: number
          practice_attempts_per_question?: number
          qualifying_assignment_minimum_achievement?: number
          requires_mastery_challenge?: boolean
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          strong_baseline_threshold: number
          updated_at?: string
          version: number
        }
        Update: {
          allow_qualifying_assignment_evidence?: boolean
          assignment_evidence_combination_version?: string
          assignment_evidence_maximum_question_equivalents?: number
          code?: string
          created_at?: string
          created_by?: string | null
          critical_skill_achievement_threshold?: number
          critical_skill_coverage_threshold?: number
          curriculum_topic_id?: string
          formal_scored_attempts_per_question?: number
          id?: string
          minimum_questions_per_critical_skill?: number
          minimum_reasoning_achievement_threshold?: number
          minimum_reasoning_evidence_count?: number
          name?: string
          overall_achievement_threshold?: number
          practice_attempts_per_question?: number
          qualifying_assignment_minimum_achievement?: number
          requires_mastery_challenge?: boolean
          review_notes?: string | null
          review_status?: Database["public"]["Enums"]["question_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          strong_baseline_threshold?: number
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "topic_mastery_policies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_mastery_policies_curriculum_topic_id_fkey"
            columns: ["curriculum_topic_id"]
            isOneToOne: false
            referencedRelation: "curriculum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_mastery_policies_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_mastery_policy_skills: {
        Row: {
          is_critical: boolean
          is_essential: boolean
          requires_reasoning_evidence: boolean
          skill_id: string
          topic_mastery_policy_id: string
        }
        Insert: {
          is_critical?: boolean
          is_essential?: boolean
          requires_reasoning_evidence?: boolean
          skill_id: string
          topic_mastery_policy_id: string
        }
        Update: {
          is_critical?: boolean
          is_essential?: boolean
          requires_reasoning_evidence?: boolean
          skill_id?: string
          topic_mastery_policy_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_mastery_policy_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_mastery_policy_skills_topic_mastery_policy_id_fkey"
            columns: ["topic_mastery_policy_id"]
            isOneToOne: false
            referencedRelation: "topic_mastery_policies"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_applications: {
        Row: {
          availability_notes: string | null
          created_at: string
          experience: string | null
          grades_json: Json
          id: string
          personal_details_json: Json
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          subjects_json: Json
          submitted_at: string | null
          teaching_preferences_json: Json
          tutor_id: string
          updated_at: string
        }
        Insert: {
          availability_notes?: string | null
          created_at?: string
          experience?: string | null
          grades_json?: Json
          id?: string
          personal_details_json?: Json
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          subjects_json?: Json
          submitted_at?: string | null
          teaching_preferences_json?: Json
          tutor_id: string
          updated_at?: string
        }
        Update: {
          availability_notes?: string | null
          created_at?: string
          experience?: string | null
          grades_json?: Json
          id?: string
          personal_details_json?: Json
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          subjects_json?: Json
          submitted_at?: string | null
          teaching_preferences_json?: Json
          tutor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutor_applications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_applications_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: true
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "tutor_applications_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: true
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_availability_slots: {
        Row: {
          active: boolean
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          mode: string
          notes: string | null
          start_time: string
          tutor_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          mode?: string
          notes?: string | null
          start_time: string
          tutor_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          mode?: string
          notes?: string | null
          start_time?: string
          tutor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutor_availability_slots_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "tutor_availability_slots_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_deletion_receipts: {
        Row: {
          auth_account_deleted: boolean
          completed_at: string
          db_erasure_counts: Json
          id: string
          manifest_version: string
          request_id: string
          storage_files_removed: number
        }
        Insert: {
          auth_account_deleted: boolean
          completed_at?: string
          db_erasure_counts?: Json
          id?: string
          manifest_version: string
          request_id: string
          storage_files_removed?: number
        }
        Update: {
          auth_account_deleted?: boolean
          completed_at?: string
          db_erasure_counts?: Json
          id?: string
          manifest_version?: string
          request_id?: string
          storage_files_removed?: number
        }
        Relationships: [
          {
            foreignKeyName: "tutor_deletion_receipts_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "tutor_deletion_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_deletion_requests: {
        Row: {
          auth_user_id: string | null
          created_at: string
          db_erasure_counts: Json
          id: string
          last_error: string | null
          processing_claim_token: string | null
          processing_completed_at: string | null
          processing_lease_expires_at: string | null
          processing_started_at: string | null
          processing_state: string
          processing_subject_auth_user_id: string | null
          reason: string | null
          requested_by: string | null
          status: Database["public"]["Enums"]["record_status"]
          storage_files_expected: number
          storage_files_removed: number
          tutor_id: string
        }
        Insert: {
          auth_user_id?: string | null
          created_at?: string
          db_erasure_counts?: Json
          id?: string
          last_error?: string | null
          processing_claim_token?: string | null
          processing_completed_at?: string | null
          processing_lease_expires_at?: string | null
          processing_started_at?: string | null
          processing_state?: string
          processing_subject_auth_user_id?: string | null
          reason?: string | null
          requested_by?: string | null
          status?: Database["public"]["Enums"]["record_status"]
          storage_files_expected?: number
          storage_files_removed?: number
          tutor_id: string
        }
        Update: {
          auth_user_id?: string | null
          created_at?: string
          db_erasure_counts?: Json
          id?: string
          last_error?: string | null
          processing_claim_token?: string | null
          processing_completed_at?: string | null
          processing_lease_expires_at?: string | null
          processing_started_at?: string | null
          processing_state?: string
          processing_subject_auth_user_id?: string | null
          reason?: string | null
          requested_by?: string | null
          status?: Database["public"]["Enums"]["record_status"]
          storage_files_expected?: number
          storage_files_removed?: number
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutor_deletion_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_deletion_requests_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "tutor_deletion_requests_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_documents: {
        Row: {
          document_type: string
          file_size_bytes: number
          id: string
          mime_type: string
          notes: string | null
          original_filename: string
          storage_key: string
          tutor_id: string
          uploaded_at: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          document_type: string
          file_size_bytes: number
          id?: string
          mime_type: string
          notes?: string | null
          original_filename: string
          storage_key: string
          tutor_id: string
          uploaded_at?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          document_type?: string
          file_size_bytes?: number
          id?: string
          mime_type?: string
          notes?: string | null
          original_filename?: string
          storage_key?: string
          tutor_id?: string
          uploaded_at?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tutor_documents_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "tutor_documents_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_documents_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_interventions: {
        Row: {
          created_at: string
          delivered_at: string | null
          follow_up_action: string | null
          id: string
          intervention_catalogue_id: string
          learner_response: string | null
          planned_at: string | null
          recommendation_id: string | null
          session_id: string | null
          skill_id: string
          structured_observation: Json
          student_id: string
          tutor_id: string
          tutor_notes: string | null
        }
        Insert: {
          created_at?: string
          delivered_at?: string | null
          follow_up_action?: string | null
          id?: string
          intervention_catalogue_id: string
          learner_response?: string | null
          planned_at?: string | null
          recommendation_id?: string | null
          session_id?: string | null
          skill_id: string
          structured_observation?: Json
          student_id: string
          tutor_id: string
          tutor_notes?: string | null
        }
        Update: {
          created_at?: string
          delivered_at?: string | null
          follow_up_action?: string | null
          id?: string
          intervention_catalogue_id?: string
          learner_response?: string | null
          planned_at?: string | null
          recommendation_id?: string | null
          session_id?: string | null
          skill_id?: string
          structured_observation?: Json
          student_id?: string
          tutor_id?: string
          tutor_notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tutor_interventions_intervention_catalogue_id_fkey"
            columns: ["intervention_catalogue_id"]
            isOneToOne: false
            referencedRelation: "intervention_catalogue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_interventions_recommendation_id_fkey"
            columns: ["recommendation_id"]
            isOneToOne: false
            referencedRelation: "grade9_learning_recommendations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_interventions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "invoice_billable_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_interventions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_interventions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "tutoring_calendar_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_interventions_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "curriculum_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_interventions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "tutor_interventions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "tutor_interventions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_interventions_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "tutor_interventions_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_payments: {
        Row: {
          amount: number
          id: string
          notes: string | null
          paid_at: string | null
          payment_period: string
          payroll_invoice_id: string | null
          recorded_on: string | null
          status: Database["public"]["Enums"]["payment_status"]
          tutor_id: string
          voided_on: string | null
        }
        Insert: {
          amount: number
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_period: string
          payroll_invoice_id?: string | null
          recorded_on?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          tutor_id: string
          voided_on?: string | null
        }
        Update: {
          amount?: number
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_period?: string
          payroll_invoice_id?: string | null
          recorded_on?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          tutor_id?: string
          voided_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tutor_payments_payroll_invoice_id_fkey"
            columns: ["payroll_invoice_id"]
            isOneToOne: false
            referencedRelation: "finance_payroll_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_payments_payroll_invoice_id_fkey"
            columns: ["payroll_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_payments_payroll_invoice_id_fkey"
            columns: ["payroll_invoice_id"]
            isOneToOne: false
            referencedRelation: "tutor_payroll_statements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_payments_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "tutor_payments_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_recommendation_decisions: {
        Row: {
          created_at: string
          decided_at: string
          decision: Database["public"]["Enums"]["recommendation_decision"]
          id: string
          modified_sequence: string[] | null
          reason: string
          recommendation_id: string
          tutor_id: string
        }
        Insert: {
          created_at?: string
          decided_at?: string
          decision: Database["public"]["Enums"]["recommendation_decision"]
          id?: string
          modified_sequence?: string[] | null
          reason: string
          recommendation_id: string
          tutor_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string
          decision?: Database["public"]["Enums"]["recommendation_decision"]
          id?: string
          modified_sequence?: string[] | null
          reason?: string
          recommendation_id?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutor_recommendation_decisions_recommendation_id_fkey"
            columns: ["recommendation_id"]
            isOneToOne: false
            referencedRelation: "learning_recommendations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_recommendation_decisions_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "tutor_recommendation_decisions_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_student_allocations: {
        Row: {
          allowed_days_json: Json | null
          allowed_time_ranges_json: Json | null
          created_at: string
          end_date: string | null
          focus_notes: string | null
          id: string
          rate_override: number | null
          start_date: string | null
          status: Database["public"]["Enums"]["record_status"]
          student_id: string
          subject_id: string | null
          tutor_id: string
          updated_at: string
        }
        Insert: {
          allowed_days_json?: Json | null
          allowed_time_ranges_json?: Json | null
          created_at?: string
          end_date?: string | null
          focus_notes?: string | null
          id?: string
          rate_override?: number | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["record_status"]
          student_id: string
          subject_id?: string | null
          tutor_id: string
          updated_at?: string
        }
        Update: {
          allowed_days_json?: Json | null
          allowed_time_ranges_json?: Json | null
          created_at?: string
          end_date?: string | null
          focus_notes?: string | null
          id?: string
          rate_override?: number | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["record_status"]
          student_id?: string
          subject_id?: string | null
          tutor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutor_student_allocations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "tutor_student_allocations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "tutor_student_allocations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_student_allocations_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_student_allocations_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "tutor_student_allocations_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_vetting_records: {
        Row: {
          created_at: string
          evidence_reference: string | null
          expires_at: string | null
          id: string
          reviewed_at: string | null
          reviewed_by_profile_id: string | null
          status: string
          tutor_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          evidence_reference?: string | null
          expires_at?: string | null
          id?: string
          reviewed_at?: string | null
          reviewed_by_profile_id?: string | null
          status?: string
          tutor_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          evidence_reference?: string | null
          expires_at?: string | null
          id?: string
          reviewed_at?: string | null
          reviewed_by_profile_id?: string | null
          status?: string
          tutor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutor_vetting_records_reviewed_by_profile_id_fkey"
            columns: ["reviewed_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutor_vetting_records_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: true
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "tutor_vetting_records_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: true
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutoring_session_series: {
        Row: {
          created_at: string
          created_by: string
          end_time: string
          id: string
          occurrence_count: number
          organization_id: string
          recurrence_frequency: string
          recurrence_interval: number
          request_hash: string
          request_id: string
          start_date: string
          start_time: string
          tutor_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          end_time: string
          id?: string
          occurrence_count: number
          organization_id: string
          recurrence_frequency: string
          recurrence_interval: number
          request_hash: string
          request_id: string
          start_date: string
          start_time: string
          tutor_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          end_time?: string
          id?: string
          occurrence_count?: number
          organization_id?: string
          recurrence_frequency?: string
          recurrence_interval?: number
          request_hash?: string
          request_id?: string
          start_date?: string
          start_time?: string
          tutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutoring_session_series_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutoring_session_series_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutoring_session_series_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "tutoring_session_series_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutors: {
        Row: {
          approval_note: string | null
          approval_reviewed_at: string | null
          approval_reviewed_by: string | null
          approval_status: string
          created_at: string
          grades: string[]
          group_session_rate: number | null
          hourly_rate: number | null
          id: string
          profile_id: string
          qualification_band: string | null
          qualified_subjects_json: Json | null
          status: Database["public"]["Enums"]["record_status"]
          subjects: string[]
          teaching_preferences_json: Json | null
        }
        Insert: {
          approval_note?: string | null
          approval_reviewed_at?: string | null
          approval_reviewed_by?: string | null
          approval_status?: string
          created_at?: string
          grades?: string[]
          group_session_rate?: number | null
          hourly_rate?: number | null
          id?: string
          profile_id: string
          qualification_band?: string | null
          qualified_subjects_json?: Json | null
          status?: Database["public"]["Enums"]["record_status"]
          subjects?: string[]
          teaching_preferences_json?: Json | null
        }
        Update: {
          approval_note?: string | null
          approval_reviewed_at?: string | null
          approval_reviewed_by?: string | null
          approval_status?: string
          created_at?: string
          grades?: string[]
          group_session_rate?: number | null
          hourly_rate?: number | null
          id?: string
          profile_id?: string
          qualification_band?: string | null
          qualified_subjects_json?: Json | null
          status?: Database["public"]["Enums"]["record_status"]
          subjects?: string[]
          teaching_preferences_json?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "tutors_approval_reviewed_by_fkey"
            columns: ["approval_reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutors_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      volunteer_events: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          end_time: string | null
          event_date: string | null
          id: string
          location: string | null
          mode: string
          start_time: string | null
          status: Database["public"]["Enums"]["volunteer_event_status"]
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_time?: string | null
          event_date?: string | null
          id?: string
          location?: string | null
          mode?: string
          start_time?: string | null
          status?: Database["public"]["Enums"]["volunteer_event_status"]
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_time?: string | null
          event_date?: string | null
          id?: string
          location?: string | null
          mode?: string
          start_time?: string | null
          status?: Database["public"]["Enums"]["volunteer_event_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "volunteer_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      volunteer_logs: {
        Row: {
          admin_note: string | null
          created_at: string
          event_id: string | null
          evidence_document_id: string | null
          hours: number | null
          id: string
          notes: string | null
          status: Database["public"]["Enums"]["volunteer_log_status"]
          submitted_at: string | null
          tutor_id: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
          volunteered_on: string | null
        }
        Insert: {
          admin_note?: string | null
          created_at?: string
          event_id?: string | null
          evidence_document_id?: string | null
          hours?: number | null
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["volunteer_log_status"]
          submitted_at?: string | null
          tutor_id: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
          volunteered_on?: string | null
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          event_id?: string | null
          evidence_document_id?: string | null
          hours?: number | null
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["volunteer_log_status"]
          submitted_at?: string | null
          tutor_id?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
          volunteered_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "volunteer_logs_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "volunteer_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_logs_evidence_document_id_fkey"
            columns: ["evidence_document_id"]
            isOneToOne: false
            referencedRelation: "tutor_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_logs_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "volunteer_logs_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_logs_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_reports: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_stale: boolean
          payload_json: Json
          source_watermark: string
          stale_since: string | null
          student_id: string
          week_end: string
          week_start: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_stale?: boolean
          payload_json: Json
          source_watermark?: string
          stale_since?: string | null
          student_id: string
          week_end: string
          week_start: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_stale?: boolean
          payload_json?: Json
          source_watermark?: string
          stale_since?: string | null
          student_id?: string
          week_end?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "weekly_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "weekly_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      communication_clients: {
        Row: {
          academic_updates_enabled: boolean | null
          billing_guardian_id: string | null
          email: string | null
          email_enabled: boolean | null
          email_valid: boolean | null
          guardian_id: string | null
          has_authorized_guardian: boolean | null
          has_billing_recipient: boolean | null
          marketing_opt_in: boolean | null
          organization_id: string | null
          payment_reminders_enabled: boolean | null
          phone: string | null
          phone_valid: boolean | null
          preferences_updated_at: string | null
          profile_id: string | null
          recipient_name: string | null
          session_reminders_enabled: boolean | null
          student_id: string | null
          student_name: string | null
          whatsapp_enabled: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "students_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_charges: {
        Row: {
          amount: number | null
          balance: number | null
          billed_on: string | null
          due_date: string | null
          id: string | null
          notes: string | null
          payment_type: string | null
          received: number | null
          status: string | null
          student_id: string | null
          student_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_contacts: {
        Row: {
          id: string | null
          kind: string | null
          label: string | null
        }
        Relationships: []
      }
      finance_entries: {
        Row: {
          account_id: string | null
          amount: number | null
          balance: number | null
          detail: string | null
          entry_date: string | null
          id: string | null
          kind: string | null
          label: string | null
          notes: string | null
          received: number | null
          related_id: string | null
          search_text: string | null
          status: string | null
        }
        Relationships: []
      }
      finance_payroll_items: {
        Row: {
          id: string | null
          invoice_number: string | null
          payable: boolean | null
          payout_id: string | null
          payout_status: Database["public"]["Enums"]["payment_status"] | null
          period_end: string | null
          period_start: string | null
          total_amount: number | null
          tutor_id: string | null
          tutor_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "invoices_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_billable_sessions: {
        Row: {
          billing_status: string | null
          class_id: string | null
          configured_rate: number | null
          date: string | null
          duration_minutes: number | null
          group_price_id: string | null
          id: string | null
          reserved_by: string | null
          session_type: string | null
          student_id: string | null
          subject: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sessions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      student_directory_summary: {
        Row: {
          active_guardians_count: number | null
          active_tutors_count: number | null
          approved_hours: number | null
          approved_sessions_count: number | null
          archived_at: string | null
          attendance_rate: number | null
          average_mark: number | null
          billing_guardian_email: string | null
          billing_guardian_id: string | null
          billing_guardian_name: string | null
          billing_guardian_phone: string | null
          created_at: string | null
          default_hourly_rate: number | null
          email: string | null
          enrolment_notes: string | null
          full_name: string | null
          grade: string | null
          household_name: string | null
          invoice_count: number | null
          ngo_partner_id: string | null
          ngo_partner_name: string | null
          outstanding_balance: number | null
          overdue_balance: number | null
          parent_contact: string | null
          parent_name: string | null
          payment_arrangement: string | null
          payment_arrangement_notes: string | null
          phone: string | null
          present_or_late_count: number | null
          profile_id: string | null
          school: string | null
          status: Database["public"]["Enums"]["record_status"] | null
          student_id: string | null
          subjects: string[] | null
          submissions_count: number | null
          total_billed: number | null
          total_received: number | null
        }
        Relationships: [
          {
            foreignKeyName: "students_ngo_partner_id_fkey"
            columns: ["ngo_partner_id"]
            isOneToOne: false
            referencedRelation: "ngo_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_invoice_receipts: {
        Row: {
          amount: number | null
          id: string | null
          invoice_id: string | null
          received_on: string | null
          reversal_of: string | null
          reversed: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_receipts_reversal_of_fkey"
            columns: ["reversal_of"]
            isOneToOne: true
            referencedRelation: "payment_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_receipts_reversal_of_fkey"
            columns: ["reversal_of"]
            isOneToOne: true
            referencedRelation: "student_invoice_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      student_invoice_register: {
        Row: {
          balance: number | null
          discount: number | null
          due_on: string | null
          id: string | null
          invoice_number: string | null
          issued_on: string | null
          payment_id: string | null
          received: number | null
          revision: number | null
          status: string | null
          student_id: string | null
          student_name: string | null
          subtotal: number | null
          total: number | null
          updated_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_invoices_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "finance_charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_invoices_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "student_invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_payroll_statements: {
        Row: {
          adjustment_total: number | null
          bonus_total: number | null
          correction_total: number | null
          created_at: string | null
          deduction_total: number | null
          id: string | null
          invoice_number: string | null
          invoice_status: string | null
          paid_at: string | null
          payable: boolean | null
          payout_id: string | null
          payout_status: string | null
          period_end: string | null
          period_start: string | null
          period_status: string | null
          session_count: number | null
          session_earnings: number | null
          total_amount: number | null
          total_minutes: number | null
          tutor_email: string | null
          tutor_id: string | null
          tutor_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "invoices_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
        ]
      }
      tutor_work_summary: {
        Row: {
          active_allocations_count: number | null
          approved_earnings: number | null
          approved_minutes: number | null
          availability_slots_count: number | null
          completed_sessions_count: number | null
          pending_payouts: number | null
          settled_payouts: number | null
          tutor_id: string | null
        }
        Relationships: []
      }
      tutoring_calendar_sessions: {
        Row: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          completed_at: string | null
          created_at: string | null
          date: string | null
          duration_minutes: number | null
          end_time: string | null
          homework_assigned: string | null
          id: string | null
          learner_struggles: string | null
          location: string | null
          max_participants: number | null
          mode: string | null
          notes: string | null
          organization_id: string | null
          participant_ids: string[] | null
          payout_override: boolean | null
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string | null
          series_id: string | null
          session_type: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["session_status"] | null
          student_id: string | null
          student_names: string | null
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string | null
          tutor_name: string | null
          tutor_private_notes: string | null
          tutor_student_allocation_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sessions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "tutoring_session_series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "communication_clients"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_directory_summary"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutor_work_summary"
            referencedColumns: ["tutor_id"]
          },
          {
            foreignKeyName: "sessions_tutor_id_fkey"
            columns: ["tutor_id"]
            isOneToOne: false
            referencedRelation: "tutors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_tutor_student_allocation_id_fkey"
            columns: ["tutor_student_allocation_id"]
            isOneToOne: false
            referencedRelation: "tutor_student_allocations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      academic_question_requires_clearance: {
        Args: { p_item: string }
        Returns: boolean
      }
      academic_question_unmanaged: {
        Args: { p_item: string }
        Returns: boolean
      }
      academic_question_visible: { Args: { p_item: string }; Returns: boolean }
      academic_version_unmanaged: {
        Args: { p_version: string }
        Returns: boolean
      }
      academic_version_visible: {
        Args: { p_version: string }
        Returns: boolean
      }
      admin_add_class_group_price: {
        Args: {
          p_class_id: string
          p_effective_on: string
          p_flat_fee?: number
          p_student_id?: string
        }
        Returns: {
          class_id: string
          created_at: string
          effective_on: string
          flat_fee: number | null
          id: string
          student_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "class_group_prices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_global_search: {
        Args: { p_limit?: number; p_query: string }
        Returns: Json
      }
      admin_link_group_session_class: {
        Args: { p_class_id: string; p_session_id: string }
        Returns: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          class_id: string | null
          completed_at: string | null
          created_at: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string | null
          id: string
          learner_struggles: string | null
          location: string | null
          max_participants: number
          mode: string
          notes: string | null
          organization_id: string
          payout_override: boolean
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string
          series_id: string | null
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string
          tutor_private_notes: string | null
          tutor_student_allocation_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_moodle_begin_revoke_learner_link: {
        Args: {
          p_organization_id: string
          p_privacy_erasure?: boolean
          p_student_id: string
        }
        Returns: Json
      }
      admin_moodle_begin_revoke_student_by_id: {
        Args: { p_student_id: string }
        Returns: Json
      }
      admin_moodle_complete_revoke_learner_link: {
        Args: {
          p_error?: string
          p_moodle_user_id: number
          p_organization_id: string
          p_privacy_erasure?: boolean
          p_remote_ok: boolean
          p_student_id: string
        }
        Returns: Json
      }
      admin_moodle_get_sync_state: {
        Args: { p_organization_ids?: string[] }
        Returns: Json
      }
      admin_moodle_revoke_learner_link: {
        Args: { p_organization_id: string; p_student_id: string }
        Returns: Json
      }
      admin_moodle_upsert_class_link: {
        Args: {
          p_class_id: string
          p_moodle_course_id: number
          p_organization_id: string
        }
        Returns: Json
      }
      admin_moodle_upsert_grade_item_mapping: {
        Args: {
          p_approved_feedback_text: string
          p_class_id: string
          p_feedback_released: boolean
          p_marks_released: boolean
          p_moodle_item_id: number
          p_organization_id: string
          p_title: string
        }
        Returns: Json
      }
      admin_moodle_upsert_learner_link: {
        Args: {
          p_expires_at: string
          p_moodle_user_id: number
          p_organization_id: string
          p_student_id: string
          p_ws_token: string
        }
        Returns: Json
      }
      admin_moodle_upsert_resource_mapping: {
        Args: {
          p_approved_plain_text: string
          p_class_id: string
          p_cognitive_level: number
          p_moodle_module_id: number
          p_moodle_section_id: number
          p_organization_id: string
          p_resource_kind: string
          p_subtopic_id: string
          p_topic_code: string
        }
        Returns: Json
      }
      admin_remove_tutor_allocation: {
        Args: { p_allocation_id: string; p_expected_updated_at?: string }
        Returns: {
          allowed_days_json: Json | null
          allowed_time_ranges_json: Json | null
          created_at: string
          end_date: string | null
          focus_notes: string | null
          id: string
          rate_override: number | null
          start_date: string | null
          status: Database["public"]["Enums"]["record_status"]
          student_id: string
          subject_id: string | null
          tutor_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tutor_student_allocations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_replace_tutor_availability: {
        Args: { p_slots: Json; p_tutor_id: string }
        Returns: {
          active: boolean
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          mode: string
          notes: string | null
          start_time: string
          tutor_id: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "tutor_availability_slots"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_save_tutor_allocation: {
        Args: {
          p_allocation_id?: string
          p_end_date?: string
          p_expected_updated_at?: string
          p_focus_notes?: string
          p_rate_override?: number
          p_start_date?: string
          p_status?: Database["public"]["Enums"]["record_status"]
          p_student_id: string
          p_subject_id?: string
          p_tutor_id: string
        }
        Returns: {
          allowed_days_json: Json | null
          allowed_time_ranges_json: Json | null
          created_at: string
          end_date: string | null
          focus_notes: string | null
          id: string
          rate_override: number | null
          start_date: string | null
          status: Database["public"]["Enums"]["record_status"]
          student_id: string
          subject_id: string | null
          tutor_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tutor_student_allocations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      advance_my_independent_practice: {
        Args: { p_position: number; p_session: string }
        Returns: Json
      }
      anonymize_student: { Args: { p_student_id: string }; Returns: Json }
      apply_automatic_learning_evaluation: {
        Args: {
          p_is_correct: boolean
          p_learning_attempt_id: string
          p_marks_awarded: number
          p_misconception_codes?: string[]
        }
        Returns: undefined
      }
      apply_finance_action: {
        Args: { p_action: string; p_input: Json; p_request_id: string }
        Returns: undefined
      }
      apply_student_invoice_action: {
        Args: { p_action: string; p_input: Json; p_request_id: string }
        Returns: string
      }
      approve_diagnostic_blueprint: {
        Args: { p_blueprint_id: string; p_reviewer_id: string }
        Returns: undefined
      }
      approve_learning_activity_template: {
        Args: { p_reviewer_id: string; p_template_id: string }
        Returns: undefined
      }
      approve_session: {
        Args: { p_session_id: string }
        Returns: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          class_id: string | null
          completed_at: string | null
          created_at: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string | null
          id: string
          learner_struggles: string | null
          location: string | null
          max_participants: number
          mode: string
          notes: string | null
          organization_id: string
          payout_override: boolean
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string
          series_id: string | null
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string
          tutor_private_notes: string | null
          tutor_student_allocation_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      approve_topic_mastery_policy_revision: {
        Args: { p_notes?: string; p_policy_id: string }
        Returns: undefined
      }
      archive_guardian_record: {
        Args: { p_archive: boolean; p_guardian_id: string; p_reason?: string }
        Returns: Json
      }
      archive_student_profile: {
        Args: { p_archive: boolean; p_reason?: string; p_student_id: string }
        Returns: Json
      }
      assert_learning_assessment_session_owner: {
        Args: { p_session_id: string }
        Returns: {
          assessment_type: string
          attempt_number: number
          created_at: string
          curriculum_topic_id: string | null
          curriculum_version_id: string
          expires_at: string
          finalised_at: string | null
          id: string
          learner_recommendation: Json
          learning_assessment_definition_id: string
          learning_assessment_form_version_id: string
          original_expires_at: string
          percentage: number | null
          policy_snapshot: Json
          raw_score: number | null
          reassessment_reason: string | null
          start_idempotency_key: string
          started_at: string
          status: string
          student_id: string
          submitted_at: string | null
          topic_mastery_policy_id: string | null
          total_marks: number | null
        }
        SetofOptions: {
          from: "*"
          to: "learning_assessment_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      assignment_evidence_for_mastery_session: {
        Args: {
          p_reasoning_only?: boolean
          p_session_id: string
          p_skill_id: string
        }
        Returns: {
          achievement: number
          contribution_count: number
          equivalent_correct_count: number
          evidence_basis: string
          evidence_id: string
          source_snapshot: Json
        }[]
      }
      authorize_learning_assessment_reassessment: {
        Args: {
          p_expires_at?: string
          p_prior_session_id: string
          p_reason: string
          p_reassessment_definition_id: string
        }
        Returns: string
      }
      begin_assignment_submission_attempt: {
        Args: {
          p_assignment_id: string
          p_content_sha256: string
          p_mime_type: string
          p_original_filename: string
          p_size_bytes: number
          p_storage_key: string
          p_submission_id: string
          p_text_answer: string
          p_text_answer_sha256: string
        }
        Returns: {
          submission_id: string
        }[]
      }
      begin_assignment_submission_pages: {
        Args: {
          p_additional_files?: Json
          p_assignment_id: string
          p_content_sha256: string
          p_mime_type: string
          p_original_filename: string
          p_size_bytes: number
          p_storage_key: string
          p_submission_id: string
          p_text_answer: string
          p_text_answer_sha256: string
        }
        Returns: {
          submission_id: string
        }[]
      }
      begin_student_privacy_deletion: {
        Args: { p_request_id: string }
        Returns: Json
      }
      begin_tutor_deletion: { Args: { p_request_id: string }; Returns: Json }
      can_access_learning_student: {
        Args: { p_student_id: string }
        Returns: boolean
      }
      can_manage_learning_for_student: {
        Args: { p_student_id: string }
        Returns: boolean
      }
      can_mark_submission: {
        Args: { p_submission_id: string }
        Returns: boolean
      }
      can_read_assignment_submission_file: {
        Args: { p_name: string }
        Returns: boolean
      }
      can_remove_assignment_stage: {
        Args: { p_bucket: string; p_name: string }
        Returns: boolean
      }
      can_student_access_assignment: {
        Args: {
          p_assignment_id: string
          p_student_id?: string
          p_submission_id?: string
        }
        Returns: boolean
      }
      can_student_read_assignment_paper: {
        Args: { p_name: string }
        Returns: boolean
      }
      can_write_uncommitted_assignment_submission_storage: {
        Args: { p_storage_key: string }
        Returns: boolean
      }
      cancel_scheduled_communication: {
        Args: { p_message_id: string; p_reason?: string }
        Returns: string
      }
      cancel_tutoring_session: {
        Args: {
          p_future_series?: boolean
          p_reason: string
          p_session_id: string
        }
        Returns: number
      }
      check_and_record_edge_function_rate_limit: {
        Args: {
          p_function_name: string
          p_limit: number
          p_subject_id: string
          p_window_seconds: number
        }
        Returns: boolean
      }
      claim_ai_grading_job: {
        Args: { p_submission_id: string }
        Returns: {
          additional_files: Json
          ai_assignment_snapshot_json: Json
          ai_confidence: number | null
          ai_feedback: string | null
          ai_graded_at: string | null
          ai_grading_status: string
          ai_job_attempts: number
          ai_job_available_at: string
          ai_job_claim_token: string | null
          ai_job_claimed_at: string | null
          ai_job_last_error: string | null
          ai_job_lease_expires_at: string | null
          ai_marks_awarded: number | null
          ai_math_result_json: Json | null
          ai_rubric_scores_json: Json
          assignment_id: string
          content_sha256: string | null
          feedback: string | null
          feedback_released: boolean
          file_url: string | null
          id: string
          is_late: boolean | null
          is_latest: boolean
          marks_awarded: number | null
          marks_released: boolean
          mime_type: string | null
          original_filename: string | null
          released_at: string | null
          revision: number
          rubric_scores_json: Json
          size_bytes: number | null
          status: Database["public"]["Enums"]["submission_status"]
          storage_key: string | null
          student_id: string
          submitted_at: string
          text_answer: string | null
          text_answer_sha256: string | null
          version_number: number
        }
        SetofOptions: {
          from: "*"
          to: "assignment_submissions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_next_ai_grading_job: {
        Args: never
        Returns: {
          additional_files: Json
          ai_assignment_snapshot_json: Json
          ai_confidence: number | null
          ai_feedback: string | null
          ai_graded_at: string | null
          ai_grading_status: string
          ai_job_attempts: number
          ai_job_available_at: string
          ai_job_claim_token: string | null
          ai_job_claimed_at: string | null
          ai_job_last_error: string | null
          ai_job_lease_expires_at: string | null
          ai_marks_awarded: number | null
          ai_math_result_json: Json | null
          ai_rubric_scores_json: Json
          assignment_id: string
          content_sha256: string | null
          feedback: string | null
          feedback_released: boolean
          file_url: string | null
          id: string
          is_late: boolean | null
          is_latest: boolean
          marks_awarded: number | null
          marks_released: boolean
          mime_type: string | null
          original_filename: string | null
          released_at: string | null
          revision: number
          rubric_scores_json: Json
          size_bytes: number | null
          status: Database["public"]["Enums"]["submission_status"]
          storage_key: string | null
          student_id: string
          submitted_at: string
          text_answer: string | null
          text_answer_sha256: string | null
          version_number: number
        }
        SetofOptions: {
          from: "*"
          to: "assignment_submissions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_next_communication_message: {
        Args: never
        Returns: {
          attempt_count: number
          blocked_reason: string | null
          body_snapshot: string
          cancellation_reason: string | null
          cancelled_at: string | null
          category: string
          channel: string
          claim_token: string | null
          created_at: string
          created_by: string | null
          delivered_at: string | null
          document_id: string | null
          document_kind: string | null
          failed_at: string | null
          failure_category: string | null
          guardian_id: string | null
          id: string
          idempotency_key: string
          last_attempted_at: string | null
          last_error: string | null
          lease_expires_at: string | null
          manual_retry_count: number
          max_attempts: number
          message_class: string
          next_attempt_at: string
          organization_id: string | null
          processing_started_at: string | null
          provider: string | null
          provider_language_snapshot: string
          provider_message_id: string | null
          provider_template_name_snapshot: string | null
          read_at: string | null
          recipient_email: string | null
          recipient_name: string
          recipient_phone: string | null
          recipient_profile_id: string | null
          recipient_role: string
          related_id: string | null
          related_type: string | null
          scheduled_at: string
          sent_at: string | null
          status: string
          student_id: string | null
          subject_snapshot: string | null
          template_id: string | null
          template_key: string
          template_version: number
          trigger_event: string
          unknown_at: string | null
          updated_at: string
          variable_names_snapshot: Json
          variables_json: Json
        }[]
        SetofOptions: {
          from: "*"
          to: "communication_messages"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_next_notification_outbox_event: {
        Args: never
        Returns: {
          claim_token: string
          id: string
          payload_json: Json
        }[]
      }
      claim_next_student_privacy_deletion: {
        Args: { p_claim_token: string }
        Returns: string
      }
      claim_student_privacy_deletion: {
        Args: { p_claim_token: string; p_request_id: string }
        Returns: Json
      }
      claim_tutor_deletion: {
        Args: { p_claim_token: string; p_request_id: string }
        Returns: Json
      }
      cleanup_orphaned_assignment_assets: { Args: never; Returns: number }
      clear_academic_question_for_approval: {
        Args: { p_reference: string; p_resolution: string; p_version: string }
        Returns: undefined
      }
      complete_ai_grading_job: {
        Args: {
          p_ai_confidence: number
          p_ai_feedback: string
          p_ai_graded_at?: string
          p_ai_marks_awarded: number
          p_ai_rubric_scores_json: Json
          p_claim_token: string
          p_submission_id: string
        }
        Returns: boolean
      }
      complete_communication_message: {
        Args: {
          p_claim_token: string
          p_message_id: string
          p_provider: string
          p_provider_message_id: string
        }
        Returns: undefined
      }
      complete_my_learning_activity: {
        Args: { p_activity_code: string }
        Returns: undefined
      }
      complete_my_learning_retention_check: {
        Args: { p_activity_code: string; p_retention_check_id: string }
        Returns: string
      }
      complete_tutoring_session: {
        Args: {
          p_actual_minutes: number
          p_attendance: Json
          p_homework_assigned: string
          p_lesson_notes: string
          p_session_id: string
          p_student_summary: string
          p_topics_covered: string
          p_tutor_private_notes: string
        }
        Returns: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          class_id: string | null
          completed_at: string | null
          created_at: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string | null
          id: string
          learner_struggles: string | null
          location: string | null
          max_participants: number
          mode: string
          notes: string | null
          organization_id: string
          payout_override: boolean
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string
          series_id: string | null
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string
          tutor_private_notes: string | null
          tutor_student_allocation_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_assignment_submission_attempt: {
        Args: {
          p_assignment_id: string
          p_file_url: string
          p_mime_type: string
          p_original_filename: string
          p_size_bytes: number
          p_storage_key: string
          p_submission_id: string
          p_text_answer: string
        }
        Returns: {
          submission_id: string
        }[]
      }
      confirm_assignment_submission_attempt_digest: {
        Args: {
          p_assignment_id: string
          p_content_sha256: string
          p_submission_id: string
          p_text_answer_sha256: string
        }
        Returns: {
          submission_id: string
        }[]
      }
      content_admin_required: { Args: never; Returns: undefined }
      create_adjustment: {
        Args: {
          p_amount: number
          p_reason: string
          p_related_session_id: string
          p_tutor_id: string
          p_type: Database["public"]["Enums"]["adjustment_type"]
          p_week_start: string
        }
        Returns: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string
          id: string
          pay_period_id: string
          reason: string
          related_session_id: string | null
          status: Database["public"]["Enums"]["adjustment_status"]
          tutor_id: string
          type: Database["public"]["Enums"]["adjustment_type"]
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "adjustments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_assignment: {
        Args: {
          p_attachment_url?: string
          p_description: string
          p_due_date: string
          p_grade: string
          p_memo_url?: string
          p_organization_id: string
          p_rubric_json?: Json
          p_status: Database["public"]["Enums"]["assignment_status"]
          p_subject_id: string
          p_title: string
        }
        Returns: {
          allow_late_submissions: boolean
          allow_resubmissions: boolean
          attachment_url: string | null
          available_from: string | null
          client_request_id: string | null
          create_request_fingerprint: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          grade: string | null
          id: string
          memo_url: string | null
          organization_id: string
          revision: number
          rubric_json: Json
          status: Database["public"]["Enums"]["assignment_status"]
          subject_id: string | null
          targeted_distribution: boolean
          title: string
          total_marks: number | null
          work_type: string
        }
        SetofOptions: {
          from: "*"
          to: "assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_assignment_draft: {
        Args: {
          p_client_request_id: string
          p_description: string
          p_due_date: string
          p_grade: string
          p_organization_id: string
          p_rubric_json: Json
          p_subject_id: string
          p_title: string
        }
        Returns: {
          allow_late_submissions: boolean
          allow_resubmissions: boolean
          attachment_url: string | null
          available_from: string | null
          client_request_id: string | null
          create_request_fingerprint: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          grade: string | null
          id: string
          memo_url: string | null
          organization_id: string
          revision: number
          rubric_json: Json
          status: Database["public"]["Enums"]["assignment_status"]
          subject_id: string | null
          targeted_distribution: boolean
          title: string
          total_marks: number | null
          work_type: string
        }
        SetofOptions: {
          from: "*"
          to: "assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_exam_event: {
        Args: {
          p_exam_date: string
          p_student_id: string
          p_subject: string
          p_title: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          exam_date: string
          id: string
          organization_id: string
          student_id: string
          subject: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "student_exam_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_learning_assessment_revision: {
        Args: {
          p_assessment_definition_id: string
          p_code: string
          p_form_code: string
          p_name: string
        }
        Returns: string
      }
      create_learning_goal: {
        Args: {
          p_category?: Database["public"]["Enums"]["learning_goal_category"]
          p_current_value?: number
          p_description?: string
          p_due_date?: string
          p_status?: Database["public"]["Enums"]["learning_goal_status"]
          p_student_id: string
          p_subject?: string
          p_target_value?: number
          p_title: string
          p_visible_to_student?: boolean
          p_visible_to_tutor?: boolean
        }
        Returns: {
          category: Database["public"]["Enums"]["learning_goal_category"]
          created_at: string
          created_by: string | null
          current_value: number | null
          description: string | null
          due_date: string | null
          id: string
          organization_id: string
          status: Database["public"]["Enums"]["learning_goal_status"]
          student_id: string
          subject: string | null
          target_value: number | null
          title: string
          updated_at: string
          visible_to_student: boolean
          visible_to_tutor: boolean
        }
        SetofOptions: {
          from: "*"
          to: "learning_goals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_learning_question_revision: {
        Args: { p_material_change_note?: string; p_question_version_id: string }
        Returns: string
      }
      create_learning_recommendation: {
        Args: {
          p_mastery_evaluation_id: string
          p_reason: string
          p_reason_codes: string[]
          p_recommendation_type: Database["public"]["Enums"]["intervention_type"]
          p_recommended_sequence: string[]
          p_rule_set_id: string
          p_skill_id: string
          p_student_id: string
        }
        Returns: string
      }
      create_session: {
        Args: {
          p_date: string
          p_end_time: string
          p_idempotency_key: string
          p_location: string
          p_mode: string
          p_notes: string
          p_start_time: string
          p_student_id: string
          p_tutor_student_allocation_id: string
        }
        Returns: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          class_id: string | null
          completed_at: string | null
          created_at: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string | null
          id: string
          learner_struggles: string | null
          location: string | null
          max_participants: number
          mode: string
          notes: string | null
          organization_id: string
          payout_override: boolean
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string
          series_id: string | null
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string
          tutor_private_notes: string | null
          tutor_student_allocation_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_student_notification: {
        Args: {
          p_body: string
          p_entity_id: string
          p_entity_type: string
          p_link: string
          p_metadata: Json
          p_student_id: string
          p_title: string
          p_type: string
        }
        Returns: string
      }
      create_study_room: {
        Args: { p_grade?: string; p_subject: string }
        Returns: {
          created_at: string
          created_by: string | null
          grade: string | null
          id: string
          subject: string
        }
        SetofOptions: {
          from: "*"
          to: "community_study_rooms"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_topic_mastery_policy_revision: {
        Args: { p_name?: string; p_policy_id: string }
        Returns: string
      }
      create_volunteer_event: {
        Args: {
          p_description?: string
          p_end_time?: string
          p_event_date?: string
          p_location?: string
          p_mode?: string
          p_start_time?: string
          p_status?: Database["public"]["Enums"]["volunteer_event_status"]
          p_title: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          description: string | null
          end_time: string | null
          event_date: string | null
          id: string
          location: string | null
          mode: string
          start_time: string | null
          status: Database["public"]["Enums"]["volunteer_event_status"]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "volunteer_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_volunteer_log: {
        Args: {
          p_event_id?: string
          p_evidence_document_id?: string
          p_hours?: number
          p_notes?: string
          p_volunteered_on?: string
        }
        Returns: {
          admin_note: string | null
          created_at: string
          event_id: string | null
          evidence_document_id: string | null
          hours: number | null
          id: string
          notes: string | null
          status: Database["public"]["Enums"]["volunteer_log_status"]
          submitted_at: string | null
          tutor_id: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
          volunteered_on: string | null
        }
        SetofOptions: {
          from: "*"
          to: "volunteer_logs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      current_active_student_id: { Args: never; Returns: string }
      current_approved_active_tutor_id: { Args: never; Returns: string }
      current_org_ids: { Args: never; Returns: string[] }
      current_org_role: {
        Args: { org: string }
        Returns: Database["public"]["Enums"]["org_member_role"]
      }
      current_profile_id: { Args: never; Returns: string }
      current_profile_role: {
        Args: never
        Returns: Database["public"]["Enums"]["user_role"]
      }
      current_student_class_ids: { Args: never; Returns: string[] }
      current_student_id: { Args: never; Returns: string }
      current_student_identity_id: { Args: never; Returns: string }
      current_student_org_id: { Args: never; Returns: string }
      current_tutor_class_ids: { Args: never; Returns: string[] }
      current_tutor_id: { Args: never; Returns: string }
      current_tutor_identity_id: { Args: never; Returns: string }
      current_tutor_onboarding_id: { Args: never; Returns: string }
      decide_learning_recommendation:
        | {
            Args: {
              p_decision: Database["public"]["Enums"]["recommendation_decision"]
              p_modified_sequence?: string[]
              p_reason: string
              p_recommendation_id: string
            }
            Returns: string
          }
        | {
            Args: {
              p_activity_id?: string
              p_decision: string
              p_note?: string
              p_recommendation_id: string
            }
            Returns: {
              activity_id: string
              calculation_version: string
              decided_at: string | null
              decided_by_profile_id: string | null
              decision_note: string | null
              expires_at: string
              id: string
              learner_copy: string
              proposed_at: string
              rationale_json: Json
              skill_id: string
              status: string
              student_id: string
            }
            SetofOptions: {
              from: "*"
              to: "learning_recommendations"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      decide_tutor_application: {
        Args: { p_application_id: string; p_note: string; p_status: string }
        Returns: {
          availability_notes: string | null
          created_at: string
          experience: string | null
          grades_json: Json
          id: string
          personal_details_json: Json
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          subjects_json: Json
          submitted_at: string | null
          teaching_preferences_json: Json
          tutor_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tutor_applications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      deliver_student_progress_report: {
        Args: {
          p_channels?: string[]
          p_report_id: string
          p_request_id: string
          p_scheduled_at?: string
        }
        Returns: Json
      }
      discard_assignment_staged_assets: {
        Args: {
          p_assignment_id: string
          p_attachment_url?: string
          p_memo_url?: string
        }
        Returns: number
      }
      dispatch_notification_outbox_event: {
        Args: { p_claim_token: string; p_event_id: string }
        Returns: string
      }
      enqueue_account_onboarding_communication: {
        Args: {
          p_event_type: string
          p_profile_id: string
          p_request_id?: string
          p_role: string
        }
        Returns: string
      }
      enqueue_ai_grading: {
        Args: { p_submission_id: string }
        Returns: boolean
      }
      enqueue_client_communication: {
        Args: {
          p_channel: string
          p_related_id?: string
          p_related_type?: string
          p_request_id: string
          p_scheduled_at?: string
          p_student_id: string
          p_template_key: string
          p_variables?: Json
        }
        Returns: string
      }
      enqueue_operational_exception_alerts: {
        Args: { p_now?: string }
        Returns: number
      }
      enqueue_overdue_payment_reminders: {
        Args: { p_now?: string }
        Returns: number
      }
      enqueue_upcoming_assignment_reminders: {
        Args: { p_now?: string }
        Returns: number
      }
      enqueue_upcoming_session_reminders: {
        Args: { p_now?: string }
        Returns: number
      }
      erase_student_privacy_data: {
        Args: { p_claim_token?: string; p_request_id: string }
        Returns: Json
      }
      erase_tutor_data:
        | {
            Args: { p_claim_token?: string; p_request_id: string }
            Returns: Json
          }
        | {
            Args: { p_request_id: string; p_storage_files_removed: number }
            Returns: undefined
          }
      evaluate_learning_attempt: {
        Args: {
          p_is_correct: boolean
          p_learning_attempt_id: string
          p_marks_awarded: number
          p_tutor_observation?: string
        }
        Returns: undefined
      }
      evaluate_topic_mastery_from_assessment_session: {
        Args: { p_session_id: string }
        Returns: string
      }
      export_student_data: { Args: { p_student_id: string }; Returns: Json }
      extend_learning_assessment_session: {
        Args: {
          p_added_minutes: number
          p_reason: string
          p_session_id: string
        }
        Returns: string
      }
      fail_ai_grading_job: {
        Args: {
          p_claim_token: string
          p_error: string
          p_retry_after_minutes?: number
          p_submission_id: string
        }
        Returns: boolean
      }
      fail_communication_message: {
        Args: {
          p_claim_token: string
          p_error_code: string
          p_failure_category?: string
          p_message_id: string
          p_outcome?: string
          p_retryable?: boolean
        }
        Returns: undefined
      }
      fail_notification_outbox_event: {
        Args: {
          p_claim_token: string
          p_error_code: string
          p_event_id: string
        }
        Returns: undefined
      }
      finalize_assignment_publication: {
        Args: {
          p_assignment_id: string
          p_attachment_url: string
          p_description: string
          p_due_date: string
          p_expected_revision?: number
          p_grade: string
          p_memo_url: string
          p_rubric_json?: Json
          p_status: Database["public"]["Enums"]["assignment_status"]
          p_student_ids?: string[]
          p_subject_id: string
          p_title: string
          p_total_marks?: number
        }
        Returns: {
          allow_late_submissions: boolean
          allow_resubmissions: boolean
          attachment_url: string | null
          available_from: string | null
          client_request_id: string | null
          create_request_fingerprint: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          grade: string | null
          id: string
          memo_url: string | null
          organization_id: string
          revision: number
          rubric_json: Json
          status: Database["public"]["Enums"]["assignment_status"]
          subject_id: string | null
          targeted_distribution: boolean
          title: string
          total_marks: number | null
          work_type: string
        }
        SetofOptions: {
          from: "*"
          to: "assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finalize_learning_assessment_session: {
        Args: { p_final_status?: string; p_session_id: string }
        Returns: string
      }
      finalize_student_privacy_deletion: {
        Args: { p_claim_token?: string; p_request_id: string }
        Returns: Json
      }
      finalize_tutor_deletion: {
        Args: { p_claim_token?: string; p_request_id: string }
        Returns: Json
      }
      finance_monthly_report: {
        Args: { p_from: string; p_to: string }
        Returns: {
          expenses: number
          month: string
          operating_expenses: number
          outstanding: number
          overdue: number
          overdue_count: number
          payroll: number
          profit: number
          revenue: number
          undated_payouts: number
          undated_receipts: number
        }[]
      }
      finish_math_grading_job: {
        Args: {
          p_claim_token: string
          p_error: string
          p_result: Json
          p_submission_id: string
        }
        Returns: boolean
      }
      generate_payroll_week: {
        Args: { p_week_start: string }
        Returns: {
          created_at: string
          id: string
          invoice_number: string
          period_end: string
          period_start: string
          status: Database["public"]["Enums"]["invoice_status"]
          total_amount: number
          tutor_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "invoices"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      generate_student_progress_report: {
        Args: {
          p_guardian_visible?: boolean
          p_period_end: string
          p_period_label: string
          p_period_start: string
          p_recommended_actions?: string
          p_student_id: string
          p_summary_comment?: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          gaps_json: Json
          guardian_visible: boolean
          id: string
          lessons_json: Json
          metrics_json: Json
          objectives_json: Json
          organization_id: string
          pdf_storage_path: string | null
          period_end: string
          period_label: string
          period_start: string
          published_at: string | null
          recommended_actions: string | null
          report_number: string
          results_json: Json
          status: string
          student_id: string
          subjects_json: Json
          summary_comment: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "student_progress_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      generate_weekly_report: {
        Args: { p_student_id: string; p_week_start: string }
        Returns: {
          created_at: string
          created_by: string | null
          id: string
          is_stale: boolean
          payload_json: Json
          source_watermark: string
          stale_since: string | null
          student_id: string
          week_end: string
          week_start: string
        }
        SetofOptions: {
          from: "*"
          to: "weekly_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_academic_question_catalog: {
        Args: { p_filters?: Json; p_page?: number }
        Returns: Json
      }
      get_academic_question_filters: { Args: never; Returns: Json }
      get_academic_question_review: {
        Args: { p_version: string }
        Returns: Json
      }
      get_admin_ai_grading_queue: {
        Args: { p_limit?: number }
        Returns: {
          assignment_id: string
          attempts: number
          available_at: string
          last_error: string
          lease_expires_at: string
          status: string
          submission_id: string
        }[]
      }
      get_admin_executive_dashboard: {
        Args: { p_from?: string; p_to?: string }
        Returns: Json
      }
      get_admin_grade9_educational_quality: {
        Args: { p_days: number; p_term: number }
        Returns: Json
      }
      get_admin_learning_aggregate: {
        Args: { p_from?: string; p_to?: string }
        Returns: Json
      }
      get_admin_payroll_view: { Args: { p_week_start: string }; Returns: Json }
      get_admin_progress_reports: { Args: never; Returns: Json }
      get_ai_grading_queue_metrics: {
        Args: never
        Returns: {
          job_count: number
          oldest_available_at: string
          ready_count: number
          status: string
        }[]
      }
      get_approved_diagnostic_blueprint: {
        Args: { p_code: string }
        Returns: {
          purpose: string
          question_version_id: string
          sequence_number: number
        }[]
      }
      get_assignment_distribution_library: {
        Args: { p_assignment_id?: string }
        Returns: {
          assignment: Database["public"]["Tables"]["assignments"]["Row"]
          class_count: number
          student_ids: string[]
          subject_name: string
          submission_count: number
        }[]
      }
      get_assignment_distribution_options: { Args: never; Returns: Json }
      get_assignment_marking_questions: {
        Args: { p_submission_id: string }
        Returns: Json
      }
      get_assignment_marking_queue: {
        Args: { p_offset?: number; p_scope: string; p_search?: string }
        Returns: {
          assignment_title: string
          grading_status: string
          requires_attention: boolean
          review_state: string
          student_label: string
          submission_id: string
          submitted_at: string
        }[]
      }
      get_community_challenges: {
        Args: never
        Returns: {
          created_at: string
          created_by: string
          grade: string
          has_submitted: boolean
          id: string
          subject: string
          title: string
          week_end: string
          week_start: string
          xp_reward: number
        }[]
      }
      get_community_questions: {
        Args: never
        Returns: {
          answer_count: number
          asker_name: string
          body: string
          created_at: string
          id: string
          moderation_state: Database["public"]["Enums"]["community_moderation_state"]
          profile_id: string
          status: Database["public"]["Enums"]["community_question_status"]
          subject: string
          title: string
          topic: string
          verified_answer_id: string
        }[]
      }
      get_community_rooms: {
        Args: never
        Returns: {
          created_at: string
          created_by: string
          grade: string
          id: string
          is_member: boolean
          member_count: number
          subject: string
        }[]
      }
      get_grade9_gold_standard_review_set: { Args: never; Returns: Json }
      get_grade9_learning_journey_readiness: {
        Args: { p_term?: number }
        Returns: Json
      }
      get_grade9_learning_pilot_report: { Args: never; Returns: Json }
      get_grade9_term1_assessment_content_coverage: {
        Args: never
        Returns: Json
      }
      get_grade9_term1_assessment_content_qa: { Args: never; Returns: Json }
      get_grade9_term1_assessment_publication_matrix: {
        Args: never
        Returns: Json
      }
      get_grade9_term1_learning_journey_readiness: {
        Args: never
        Returns: Json
      }
      get_grade9_term1_sprint4_content_qa: { Args: never; Returns: Json }
      get_grade9_term2_assessment_content_coverage: {
        Args: never
        Returns: Json
      }
      get_grade9_term2_assessment_content_qa: { Args: never; Returns: Json }
      get_grade9_term2_content_qa: { Args: never; Returns: Json }
      get_learning_activity_content_catalog: { Args: never; Returns: Json }
      get_learning_assessment_management_catalog: { Args: never; Returns: Json }
      get_learning_assessment_publication_validation: {
        Args: { p_assessment_definition_id: string }
        Returns: Json
      }
      get_learning_content_catalog: {
        Args: {
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_status?: Database["public"]["Enums"]["question_review_status"]
        }
        Returns: Json
      }
      get_learning_question: {
        Args: { p_question_version_id: string }
        Returns: {
          activity_type: Database["public"]["Enums"]["question_activity_type"]
          calculator_policy: Database["public"]["Enums"]["calculator_policy"]
          cognitive_level: Database["public"]["Enums"]["caps_cognitive_level"]
          hints: Json
          marks: number
          prompt: string
          question_version_id: string
          representation: Database["public"]["Enums"]["math_representation"]
        }[]
      }
      get_learning_question_display: {
        Args: { p_question_version_id: string }
        Returns: {
          activity_type: Database["public"]["Enums"]["question_activity_type"]
          calculator_policy: Database["public"]["Enums"]["calculator_policy"]
          cognitive_level: Database["public"]["Enums"]["caps_cognitive_level"]
          hints: Json
          marks: number
          options: Json
          prompt: string
          question_type: string
          question_version_id: string
          representation: Database["public"]["Enums"]["math_representation"]
        }[]
      }
      get_learning_question_import_batches: { Args: never; Returns: Json }
      get_learning_skill_content_catalog: { Args: never; Returns: Json }
      get_learning_video_resource_catalog: { Args: never; Returns: Json }
      get_moodle_learner_context: {
        Args: {
          p_class_ids: string[]
          p_organization_id: string
          p_student_id: string
        }
        Returns: Json
      }
      get_my_approved_diagnostic_state: {
        Args: { p_code: string }
        Returns: {
          attempt_id: string
          attempt_status: Database["public"]["Enums"]["attempt_status"]
          purpose: string
          question_version_id: string
          sequence_number: number
          submitted_at: string
        }[]
      }
      get_my_approved_learning_video_resources: {
        Args: never
        Returns: {
          channel_name: string
          description: string
          display_order: number
          duration_seconds: number
          resource_code: string
          skill_code: string
          title: string
          youtube_url: string
        }[]
      }
      get_my_available_learning_assessments: { Args: never; Returns: Json }
      get_my_available_learning_diagnostics: {
        Args: never
        Returns: {
          completed_questions: number
          diagnostic_code: string
          diagnostic_description: string
          diagnostic_name: string
          total_questions: number
        }[]
      }
      get_my_due_learning_retention_step: { Args: never; Returns: Json }
      get_my_grade8_learning_bridge: {
        Args: { p_skill_code: string }
        Returns: Json
      }
      get_my_grade9_learning_catalogue: { Args: never; Returns: Json }
      get_my_grade9_learning_journey: {
        Args: { p_term?: number }
        Returns: Json
      }
      get_my_grade9_learning_topic: {
        Args: { p_topic_code: string }
        Returns: Json
      }
      get_my_grade9_term1_learning_journey: { Args: never; Returns: Json }
      get_my_grade9_term1_topic_learning_map: {
        Args: { p_topic_code: string }
        Returns: Json
      }
      get_my_grade9_topic_learning_map: {
        Args: { p_topic_code: string }
        Returns: Json
      }
      get_my_grade9_worksheet_questions: {
        Args: { p_page?: number; p_topic?: string }
        Returns: Json
      }
      get_my_independent_practice: {
        Args: { p_session: string }
        Returns: Json
      }
      get_my_independent_practice_catalogue: { Args: never; Returns: Json }
      get_my_learning_activity: {
        Args: { p_activity_code: string }
        Returns: Json
      }
      get_my_learning_activity_state: {
        Args: { p_activity_code: string }
        Returns: {
          attempt_id: string
          attempt_status: Database["public"]["Enums"]["attempt_status"]
          question_sequence: number
          question_version_id: string
          stage_id: string
          stage_instruction: string
          stage_sequence: number
          stage_type: Database["public"]["Enums"]["learning_activity_stage_type"]
        }[]
      }
      get_my_learning_assessment_session: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_my_learning_mastery_summary: {
        Args: never
        Returns: {
          determined_at: string
          skill_code: string
          skill_name: string
          state: Database["public"]["Enums"]["mastery_state"]
        }[]
      }
      get_my_learning_progress_summary: { Args: never; Returns: Json }
      get_my_learning_recommendations: {
        Args: never
        Returns: {
          activity_reference: string
          activity_summary: string
          activity_title: string
          estimated_minutes: number
          expires_at: string
          learner_copy: string
          recommendation_id: string
          skill_title: string
          skill_topic: string
        }[]
      }
      get_my_next_learning_step: { Args: never; Returns: Json }
      get_my_retention_activity_state: {
        Args: { p_activity_code: string; p_retention_check_id: string }
        Returns: {
          attempt_id: string
          attempt_status: Database["public"]["Enums"]["attempt_status"]
          question_sequence: number
          question_version_id: string
          stage_id: string
          stage_instruction: string
          stage_sequence: number
          stage_type: Database["public"]["Enums"]["learning_activity_stage_type"]
        }[]
      }
      get_my_revision_overview: { Args: never; Returns: Json }
      get_or_create_pay_period: {
        Args: { p_period_start_date: string }
        Returns: {
          created_at: string
          id: string
          locked_at: string | null
          locked_by: string | null
          notes: string | null
          period_end_date: string
          period_start_date: string
          status: Database["public"]["Enums"]["pay_period_status"]
        }
        SetofOptions: {
          from: "*"
          to: "pay_periods"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_org_cohort_report: { Args: { p_org_id: string }; Returns: Json }
      get_orphaned_assignment_submission_objects: {
        Args: { p_limit?: number }
        Returns: {
          bucket_id: string
          object_name: string
        }[]
      }
      get_orphaned_student_invoice_objects: {
        Args: { p_limit: number }
        Returns: {
          object_name: string
        }[]
      }
      get_parent_learning_progress_summary: { Args: never; Returns: Json }
      get_parent_learning_updates: {
        Args: never
        Returns: {
          attendance_rate: number
          completed_work_count: number
          latest_student_summary: string
          next_session_date: string
          session_count: number
          student_id: string
        }[]
      }
      get_parent_progress_reports: {
        Args: never
        Returns: {
          assignment_title: string
          feedback: string
          grade: string
          marks_awarded: number
          released_at: string
          school: string
          student_id: string
          student_name: string
          topic: string
          topic_score: number
        }[]
      }
      get_pay_period_integrity: {
        Args: { p_week_start: string }
        Returns: Json
      }
      get_question_version_review_bundle: {
        Args: { p_question_version_id: string }
        Returns: Json
      }
      get_room_messages: {
        Args: { p_room_id: string }
        Returns: {
          content: string
          created_at: string
          id: string
          moderation_state: Database["public"]["Enums"]["community_moderation_state"]
          profile_id: string
          room_id: string
          sender_name: string
        }[]
      }
      get_skill_mastery_evidence_input: {
        Args: {
          p_misconception_lookback_days: number
          p_skill_id: string
          p_student_id: string
        }
        Returns: Json
      }
      get_student_academic_analytics: {
        Args: {
          p_period_end?: string
          p_period_start?: string
          p_released_only?: boolean
          p_student_id: string
        }
        Returns: Json
      }
      get_student_accessible_assignments: {
        Args: never
        Returns: {
          allow_late_submissions: boolean
          allow_resubmissions: boolean
          attachment_url: string
          created_at: string
          description: string
          due_date: string
          grade: string
          id: string
          status: Database["public"]["Enums"]["assignment_status"]
          subject_id: string
          title: string
          total_marks: number
        }[]
      }
      get_student_assigned_tutors: {
        Args: never
        Returns: {
          email: string
          full_name: string
          id: string
        }[]
      }
      get_student_assignment_submissions: {
        Args: never
        Returns: {
          additional_files: Json
          assignment_id: string
          feedback: string
          feedback_released: boolean
          file_url: string
          id: string
          is_late: boolean
          is_latest: boolean
          marks_awarded: number
          marks_released: boolean
          mime_type: string
          original_filename: string
          released_at: string
          rubric_scores_json: Json
          size_bytes: number
          status: Database["public"]["Enums"]["submission_status"]
          storage_key: string
          student_id: string
          submitted_at: string
          text_answer: string
          version_number: number
        }[]
      }
      get_student_dashboard_metrics: { Args: never; Returns: Json }
      get_student_invoice_document: {
        Args: { p_id: string; p_kind: string }
        Returns: Json
      }
      get_student_moodle_privacy_links: {
        Args: { p_student_id: string }
        Returns: {
          organization_id: string
        }[]
      }
      get_student_privacy_storage_manifest: {
        Args: { p_request_id: string }
        Returns: {
          bucket_id: string
          object_name: string
        }[]
      }
      get_student_progress_report_document: {
        Args: { p_report_id: string }
        Returns: Json
      }
      get_student_sessions: {
        Args: never
        Returns: {
          attendance_status: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string
          id: string
          location: string
          mode: string
          scheduling_status: string
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_summary: string
          topics_covered: string
        }[]
      }
      get_tutor_allocated_students: {
        Args: never
        Returns: {
          email: string
          full_name: string
          grade: string
          school: string
          status: Database["public"]["Enums"]["record_status"]
          student_id: string
        }[]
      }
      get_tutor_deletion_draft_payslip_paths: {
        Args: { p_claim_token: string; p_request_id: string }
        Returns: string[]
      }
      get_tutor_deletion_storage_manifest: {
        Args: { p_request_id: string }
        Returns: Json
      }
      get_tutor_learning_insights: { Args: never; Returns: Json }
      get_tutor_learning_review_queue: {
        Args: never
        Returns: {
          attempt_id: string
          confidence: number
          explanation_code: string
          hint_count: number
          learner_response: Json
          question_prompt: string
          review_id: string
          student_id: string
          student_name: string
          submitted_at: string
          target_skill: string
          time_spent_seconds: number
        }[]
      }
      get_tutor_payslip_document: {
        Args: { p_invoice_id: string }
        Returns: Json
      }
      import_academic_question_drafts: {
        Args: {
          p_dry_run: boolean
          p_label: string
          p_records: Json
          p_request_key: string
        }
        Returns: Json
      }
      import_learning_question_drafts: {
        Args: { p_dry_run?: boolean; p_records: Json }
        Returns: Json
      }
      independent_practice_pool: {
        Args: never
        Returns: {
          cognitive: Database["public"]["Enums"]["caps_cognitive_level"]
          difficulty: number
          item_id: string
          representation: Database["public"]["Enums"]["math_representation"]
          signature: string
          skill_id: string
          topic_id: string
          version_id: string
          version_number: number
        }[]
      }
      independent_practice_student: { Args: never; Returns: string }
      insert_session_history: {
        Args: {
          p_after_json: Json
          p_before_json: Json
          p_change_type: string
          p_session_id: string
        }
        Returns: string
      }
      is_platform_admin: { Args: never; Returns: boolean }
      is_tutor_session_available: {
        Args: {
          p_date: string
          p_end_time: string
          p_exclude_session_id?: string
          p_start_time: string
          p_tutor_id: string
        }
        Returns: boolean
      }
      join_study_room: { Args: { p_room_id: string }; Returns: undefined }
      learning_assessment_eligibility: {
        Args: { p_assessment_definition_id: string; p_student_id: string }
        Returns: Json
      }
      lock_pay_period: {
        Args: { p_week_start: string }
        Returns: {
          created_at: string
          id: string
          locked_at: string | null
          locked_by: string | null
          notes: string | null
          period_end_date: string
          period_start_date: string
          status: Database["public"]["Enums"]["pay_period_status"]
        }
        SetofOptions: {
          from: "*"
          to: "pay_periods"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      lock_payroll_week_mutation: {
        Args: { p_week_start: string }
        Returns: undefined
      }
      log_audit_event: {
        Args: {
          p_action: string
          p_entity_id: string
          p_entity_type: string
          p_metadata?: Json
        }
        Returns: string
      }
      mark_all_notifications_read: { Args: never; Returns: number }
      mark_assignment_submission: {
        Args: {
          p_expected_revision?: number
          p_feedback: string
          p_feedback_released?: boolean
          p_marks_awarded: number
          p_marks_released?: boolean
          p_rubric_scores?: Json
          p_status: Database["public"]["Enums"]["submission_status"]
          p_submission_id: string
        }
        Returns: {
          additional_files: Json
          ai_assignment_snapshot_json: Json
          ai_confidence: number | null
          ai_feedback: string | null
          ai_graded_at: string | null
          ai_grading_status: string
          ai_job_attempts: number
          ai_job_available_at: string
          ai_job_claim_token: string | null
          ai_job_claimed_at: string | null
          ai_job_last_error: string | null
          ai_job_lease_expires_at: string | null
          ai_marks_awarded: number | null
          ai_math_result_json: Json | null
          ai_rubric_scores_json: Json
          assignment_id: string
          content_sha256: string | null
          feedback: string | null
          feedback_released: boolean
          file_url: string | null
          id: string
          is_late: boolean | null
          is_latest: boolean
          marks_awarded: number | null
          marks_released: boolean
          mime_type: string | null
          original_filename: string | null
          released_at: string | null
          revision: number
          rubric_scores_json: Json
          size_bytes: number | null
          status: Database["public"]["Enums"]["submission_status"]
          storage_key: string | null
          student_id: string
          submitted_at: string
          text_answer: string | null
          text_answer_sha256: string | null
          version_number: number
        }[]
        SetofOptions: {
          from: "*"
          to: "assignment_submissions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      mark_notification_read: {
        Args: { p_notification_id: string }
        Returns: {
          body: string
          created_at: string
          created_by: string | null
          dedupe_key: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          is_read: boolean
          link: string | null
          metadata_json: Json
          outbox_event_id: string | null
          read_at: string | null
          student_id: string
          title: string
          type: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "student_notifications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      mark_student_privacy_auth_banned: {
        Args: { p_claim_token?: string; p_request_id: string }
        Returns: undefined
      }
      mark_student_privacy_auth_deleted: {
        Args: { p_claim_token?: string; p_request_id: string }
        Returns: undefined
      }
      mark_student_privacy_storage_deleted: {
        Args: {
          p_claim_token?: string
          p_files_removed: number
          p_request_id: string
        }
        Returns: undefined
      }
      mark_tutor_deletion_auth_banned: {
        Args: { p_claim_token?: string; p_request_id: string }
        Returns: undefined
      }
      mark_tutor_deletion_auth_deleted: {
        Args: { p_claim_token?: string; p_request_id: string }
        Returns: undefined
      }
      mark_tutor_deletion_storage_deleted: {
        Args: {
          p_claim_token?: string
          p_files_removed: number
          p_request_id: string
        }
        Returns: undefined
      }
      materialize_learning_retention_checks: {
        Args: { p_as_of?: string }
        Returns: number
      }
      moderate_community_text: {
        Args: { p_content: string }
        Returns: {
          flags: Json
          state: Database["public"]["Enums"]["community_moderation_state"]
        }[]
      }
      monitoring_health_probe: {
        Args: never
        Returns: {
          status: string
        }[]
      }
      onboard_current_user: {
        Args: {
          p_full_name: string
          p_grade?: string
          p_grades?: string[]
          p_parent_contact?: string
          p_parent_name?: string
          p_phone?: string
          p_role: string
          p_school?: string
          p_subjects?: string[]
        }
        Returns: Json
      }
      open_my_independent_practice_hint: {
        Args: { p_opened: number; p_position: number; p_session: string }
        Returns: Json
      }
      payroll_week_start: { Args: { p_date: string }; Returns: string }
      persist_automatic_learning_decision: {
        Args: {
          p_evidence_ids: string[]
          p_fingerprint: string
          p_mastery_rule_set_id: string
          p_reason: string
          p_reason_codes: string[]
          p_recommendation_reason?: string
          p_recommendation_reason_codes?: string[]
          p_recommendation_rule_set_id?: string
          p_recommendation_skill_id?: string
          p_recommendation_type?: Database["public"]["Enums"]["intervention_type"]
          p_recommended_sequence?: string[]
          p_skill_id: string
          p_state: Database["public"]["Enums"]["mastery_state"]
          p_student_id: string
        }
        Returns: string
      }
      post_room_message: {
        Args: { p_content: string; p_room_id: string }
        Returns: {
          content: string
          created_at: string
          id: string
          moderation_flags: Json
          moderation_state: Database["public"]["Enums"]["community_moderation_state"]
          profile_id: string
          room_id: string
        }
        SetofOptions: {
          from: "*"
          to: "community_room_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      process_privacy_request: { Args: { p_request_id: string }; Returns: Json }
      publish_learning_assessment_form: {
        Args: { p_assessment_definition_id: string }
        Returns: string
      }
      qualify_assignment_mastery_evidence: {
        Args: {
          p_achievement: number
          p_assignment_submission_id: string
          p_evidence_basis?: string
          p_independent_evidence_count?: number
          p_is_mathematical_reasoning_evidence: boolean
          p_qualification_rationale: string
          p_skill_id: string
          p_source_snapshot?: Json
          p_topic_mastery_policy_id: string
        }
        Returns: string
      }
      queue_learning_attempt_review: {
        Args: { p_explanation_code: string; p_learning_attempt_id: string }
        Returns: undefined
      }
      recompute_career_progress_snapshot: {
        Args: {
          p_goal_id: string
          p_recommended_subjects: string[]
          p_student_id: string
        }
        Returns: {
          alignment_score: number
          created_at: string
          goal_id: string
          id: string
          metrics_json: Json
          organization_id: string
          reasons_json: Json
          student_id: string
        }
        SetofOptions: {
          from: "*"
          to: "career_progress_snapshots"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      recompute_learner_question_type_state: {
        Args: { p_question_type_id: string; p_student_id: string }
        Returns: {
          calculation_version: string
          computed_at: string
          confidence: number
          evidence_count: number
          instructional_state: string
          internal_score: number | null
          question_type_id: string
          recent_trend: number | null
          student_id: string
        }
        SetofOptions: {
          from: "*"
          to: "learner_question_type_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      recompute_learner_skill_state: {
        Args: { p_skill_id: string; p_student_id: string }
        Returns: {
          calculation_version: string
          computed_at: string
          confidence: number
          evidence_count: number
          evidence_window_end: string | null
          evidence_window_start: string | null
          instructional_state: string
          internal_score: number | null
          recent_trend: number | null
          skill_id: string
          student_id: string
        }
        SetofOptions: {
          from: "*"
          to: "learner_skill_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      recompute_student_risk_snapshot: {
        Args: { p_score_date?: string; p_student_id: string }
        Returns: {
          created_at: string
          id: string
          metrics_json: Json
          momentum_score: number
          organization_id: string
          reasons_json: Json
          recommended_actions_json: Json
          risk_score: number
          score_date: string
          student_id: string
        }
        SetofOptions: {
          from: "*"
          to: "student_score_snapshots"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reconcile_automatic_learner_misconceptions: {
        Args: { p_student_id: string }
        Returns: number
      }
      record_audit_event: {
        Args: {
          p_action: string
          p_entity_id: string
          p_entity_type: string
          p_metadata?: Json
        }
        Returns: string
      }
      record_baseline_assessment: {
        Args: {
          p_cognitive_breakdown?: Json
          p_completed_at?: string
          p_grade?: string
          p_level_band?: string
          p_recommended_next_steps?: Json
          p_score: number
          p_source_type?: Database["public"]["Enums"]["baseline_source_type"]
          p_student_id: string
          p_subject: string
          p_topic_breakdown?: Json
          p_total: number
        }
        Returns: {
          cognitive_breakdown_json: Json
          completed_at: string
          created_at: string
          created_by: string | null
          grade: string | null
          id: string
          level_band: string | null
          organization_id: string
          percentage: number
          recommended_next_steps_json: Json
          score: number
          source_type: Database["public"]["Enums"]["baseline_source_type"]
          student_id: string
          subject: string
          topic_breakdown_json: Json
          total: number
        }
        SetofOptions: {
          from: "*"
          to: "baseline_assessments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_communication_delivery: {
        Args: {
          p_event_type: string
          p_failure_category?: string
          p_message_id?: string
          p_occurred_at?: string
          p_payload?: Json
          p_provider: string
          p_provider_event_id: string
          p_provider_message_id: string
          p_status: string
        }
        Returns: string
      }
      record_intervention_outcome: {
        Args: {
          p_learning_attempt_skill_evidence_id?: string
          p_mastery_evaluation_id?: string
          p_outcome_note?: string
          p_outcome_stage: string
          p_tutor_intervention_id: string
        }
        Returns: string
      }
      record_learner_misconception: {
        Args: {
          p_learning_attempt_ids?: string[]
          p_misconception_id: string
          p_reason: string
          p_state: Database["public"]["Enums"]["misconception_state"]
          p_student_id: string
        }
        Returns: string
      }
      record_learning_attempt: {
        Args: {
          p_confidence?: number
          p_evidence_context?: Database["public"]["Enums"]["evidence_context"]
          p_idempotency_key?: string
          p_question_version_id: string
          p_response: Json
          p_session_id?: string
          p_source_submission_id?: string
          p_student_id: string
          p_time_spent_seconds?: number
        }
        Returns: string
      }
      record_learning_attempt_hint_open: {
        Args: { p_learning_attempt_id: string; p_question_hint_id: string }
        Returns: undefined
      }
      record_learning_evidence: {
        Args: {
          p_evidence_type: string
          p_learner_visible?: boolean
          p_observed_at?: string
          p_question_type_id?: string
          p_score: number
          p_skill_id: string
          p_source_reference: string
          p_source_submission_id?: string
          p_student_id: string
        }
        Returns: {
          created_at: string
          created_by_profile_id: string | null
          evidence_type: string
          id: string
          learner_visible: boolean
          observed_at: string
          question_type_id: string | null
          reviewed_at: string
          score: number
          skill_id: string
          source_reference: string
          source_submission_id: string | null
          student_id: string
        }
        SetofOptions: {
          from: "*"
          to: "learning_evidence"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_orphaned_assignment_submission_cleanup: {
        Args: { p_removed_count: number }
        Returns: undefined
      }
      record_skill_mastery_evaluation: {
        Args: {
          p_attempt_evidence_ids?: string[]
          p_misconception_ids?: string[]
          p_reason: string
          p_reason_codes: string[]
          p_rule_set_id: string
          p_skill_id: string
          p_state: Database["public"]["Enums"]["mastery_state"]
          p_student_id: string
        }
        Returns: string
      }
      record_student_privacy_deletion_error: {
        Args: {
          p_claim_token: string
          p_error: string
          p_request_id: string
          p_stage: string
        }
        Returns: undefined
      }
      record_student_privacy_storage_manifest: {
        Args: {
          p_claim_token?: string
          p_files_expected: number
          p_request_id: string
        }
        Returns: undefined
      }
      record_tutor_deletion_error: {
        Args: {
          p_claim_token: string
          p_error: string
          p_request_id: string
          p_stage: string
        }
        Returns: undefined
      }
      record_tutor_deletion_storage_manifest: {
        Args: {
          p_claim_token?: string
          p_files_expected: number
          p_request_id: string
        }
        Returns: undefined
      }
      record_tutor_document: {
        Args: {
          p_document_type: string
          p_file_size_bytes: number
          p_mime_type: string
          p_original_filename: string
          p_storage_key: string
        }
        Returns: {
          document_type: string
          file_size_bytes: number
          id: string
          mime_type: string
          notes: string | null
          original_filename: string
          storage_key: string
          tutor_id: string
          uploaded_at: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "tutor_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_tutor_intervention: {
        Args: {
          p_delivered_at?: string
          p_follow_up_action?: string
          p_intervention_catalogue_id: string
          p_learner_response?: string
          p_recommendation_id?: string
          p_session_id?: string
          p_skill_id: string
          p_structured_observation?: Json
          p_student_id: string
          p_tutor_notes?: string
        }
        Returns: string
      }
      record_tutor_vetting: {
        Args: {
          p_evidence_reference?: string
          p_expires_at?: string
          p_reviewed_at: string
          p_status: string
          p_tutor_id: string
        }
        Returns: {
          created_at: string
          evidence_reference: string | null
          expires_at: string | null
          id: string
          reviewed_at: string | null
          reviewed_by_profile_id: string | null
          status: string
          tutor_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tutor_vetting_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      refresh_learning_recommendation: {
        Args: { p_skill_id: string; p_student_id: string }
        Returns: {
          activity_id: string
          calculation_version: string
          decided_at: string | null
          decided_by_profile_id: string | null
          decision_note: string | null
          expires_at: string
          id: string
          learner_copy: string
          proposed_at: string
          rationale_json: Json
          skill_id: string
          status: string
          student_id: string
        }
        SetofOptions: {
          from: "*"
          to: "learning_recommendations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      refresh_stale_weekly_reports: {
        Args: { p_limit?: number }
        Returns: number
      }
      reject_session: {
        Args: { p_reason: string; p_session_id: string }
        Returns: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          class_id: string | null
          completed_at: string | null
          created_at: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string | null
          id: string
          learner_struggles: string | null
          location: string | null
          max_participants: number
          mode: string
          notes: string | null
          organization_id: string
          payout_override: boolean
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string
          series_id: string | null
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string
          tutor_private_notes: string | null
          tutor_student_allocation_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      release_grade9_term1_content: {
        Args: {
          p_apply?: boolean
          p_expected_fingerprint?: string
          p_formal_review_reference?: string
          p_include_formal?: boolean
          p_review_reference?: string
        }
        Returns: Json
      }
      release_grade9_term2_content: {
        Args: {
          p_apply?: boolean
          p_expected_fingerprint?: string
          p_formal_review_reference?: string
          p_include_formal?: boolean
          p_review_reference?: string
        }
        Returns: Json
      }
      release_learning_assessment_form_solutions: {
        Args: {
          p_learning_assessment_form_version_id: string
          p_reason: string
        }
        Returns: undefined
      }
      renew_student_privacy_deletion_lease: {
        Args: { p_claim_token: string; p_request_id: string }
        Returns: boolean
      }
      renew_tutor_deletion_lease: {
        Args: { p_claim_token: string; p_request_id: string }
        Returns: boolean
      }
      replace_tutor_availability: {
        Args: { p_slots: Json }
        Returns: {
          active: boolean
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          mode: string
          notes: string | null
          start_time: string
          tutor_id: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "tutor_availability_slots"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      request_tutor_deletion: {
        Args: { p_reason?: string; p_tutor_id: string }
        Returns: string
      }
      requeue_admin_ai_grading_job: {
        Args: { p_reason: string; p_submission_id: string }
        Returns: boolean
      }
      requeue_ai_grading_job: {
        Args: { p_reason?: string; p_submission_id: string }
        Returns: boolean
      }
      require_admin_step_up: { Args: never; Returns: boolean }
      reschedule_tutoring_session: {
        Args: {
          p_date: string
          p_end_time: string
          p_reason?: string
          p_session_id: string
          p_start_time: string
        }
        Returns: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          class_id: string | null
          completed_at: string | null
          created_at: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string | null
          id: string
          learner_struggles: string | null
          location: string | null
          max_participants: number
          mode: string
          notes: string | null
          organization_id: string
          payout_override: boolean
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string
          series_id: string | null
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string
          tutor_private_notes: string | null
          tutor_student_allocation_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reset_local_golden_demo: {
        Args: { p_demo_email?: string }
        Returns: Json
      }
      retry_communication_message: {
        Args: { p_confirm_ambiguous?: boolean; p_message_id: string }
        Returns: string
      }
      retry_notification_outbox_event: {
        Args: { p_event_id: string }
        Returns: string
      }
      review_learning_activity_action: {
        Args: { p_action: string; p_activity_id: string; p_notes?: string }
        Returns: undefined
      }
      review_learning_assessment_action: {
        Args: { p_action: string; p_assessment_id: string; p_notes?: string }
        Returns: undefined
      }
      review_learning_attempt: {
        Args: {
          p_feedback_note?: string
          p_marks_awarded: number
          p_outcome: string
          p_review_id: string
        }
        Returns: string
      }
      review_learning_skill_content_action: {
        Args: { p_action: string; p_content_id: string; p_notes?: string }
        Returns: undefined
      }
      review_learning_video_resource_action: {
        Args: {
          p_action: string
          p_availability_status?: string
          p_duration_seconds?: number
          p_notes?: string
          p_resource_id: string
        }
        Returns: undefined
      }
      review_question_version: {
        Args: {
          p_question_version_id: string
          p_review_notes?: string
          p_status: Database["public"]["Enums"]["question_review_status"]
        }
        Returns: undefined
      }
      review_question_version_action: {
        Args: {
          p_action: string
          p_question_version_id: string
          p_review_notes?: string
        }
        Returns: undefined
      }
      review_topic_mastery_policy_action: {
        Args: { p_action: string; p_notes?: string; p_policy_id: string }
        Returns: undefined
      }
      run_retention_cleanup: { Args: { p_apply?: boolean }; Returns: Json }
      run_retention_cleanup_scheduled: { Args: never; Returns: Json }
      save_academic_question_edits: {
        Args: { p_memo: string; p_payload: Json; p_version: string }
        Returns: string
      }
      save_assignment_distribution: {
        Args: {
          p_allow_late_submissions?: boolean
          p_allow_resubmissions?: boolean
          p_assignment_id: string
          p_attachment_url: string
          p_description: string
          p_due_date: string
          p_expected_revision?: number
          p_grade: string
          p_memo_url: string
          p_rubric_json?: Json
          p_status: Database["public"]["Enums"]["assignment_status"]
          p_student_ids?: string[]
          p_subject_id: string
          p_title: string
          p_total_marks?: number
        }
        Returns: {
          allow_late_submissions: boolean
          allow_resubmissions: boolean
          attachment_url: string | null
          available_from: string | null
          client_request_id: string | null
          create_request_fingerprint: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          grade: string | null
          id: string
          memo_url: string | null
          organization_id: string
          revision: number
          rubric_json: Json
          status: Database["public"]["Enums"]["assignment_status"]
          subject_id: string | null
          targeted_distribution: boolean
          title: string
          total_marks: number | null
          work_type: string
        }
        SetofOptions: {
          from: "*"
          to: "assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_assignment_marking_review: {
        Args: {
          p_action: string
          p_expected_revision: number
          p_feedback?: string
          p_reason?: string
          p_scores?: Json
          p_submission_id: string
        }
        Returns: {
          action: string
          actor_profile_id: string
          created_at: string
          feedback: string | null
          max_total: number | null
          original_ai: Json | null
          percentage: number | null
          raw_total: number | null
          reason: string | null
          scores: Json | null
          submission_id: string
          submission_revision: number
        }
        SetofOptions: {
          from: "*"
          to: "assignment_marking_reviews"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_communication_template: {
        Args: {
          p_active: boolean
          p_body: string
          p_change_summary?: string
          p_expected_version: number
          p_name: string
          p_provider_template_name: string
          p_provider_template_status?: string
          p_subject: string
          p_template_id: string
        }
        Returns: {
          active: boolean
          body: string
          category: string
          channel: string
          created_at: string
          created_by: string | null
          id: string
          key: string
          message_class: string
          name: string
          provider_language: string
          provider_template_name: string | null
          provider_template_status: string
          requires_human_approval: boolean
          subject: string | null
          updated_at: string
          variable_names: Json
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "communication_templates"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_learning_activity_draft: {
        Args: { p_activity_id?: string; p_payload: Json }
        Returns: string
      }
      save_learning_assessment_draft: {
        Args: { p_assessment_id?: string; p_payload: Json }
        Returns: string
      }
      save_learning_question_draft: {
        Args: { p_payload: Json; p_question_version_id?: string }
        Returns: string
      }
      save_learning_skill_content_draft: {
        Args: { p_content_id: string; p_payload: Json }
        Returns: string
      }
      save_my_learning_assessment_answer: {
        Args: {
          p_idempotency_key: string
          p_selected_option: string
          p_session_id: string
          p_session_question_id: string
        }
        Returns: undefined
      }
      save_topic_mastery_policy_assignment_evidence_requirements: {
        Args: {
          p_assignment_evidence_maximum_question_equivalents: number
          p_policy_id: string
        }
        Returns: undefined
      }
      save_topic_mastery_policy_draft: {
        Args: { p_payload: Json; p_policy_id?: string }
        Returns: string
      }
      save_topic_mastery_policy_evidence_requirements: {
        Args: {
          p_critical_skill_achievement_threshold: number
          p_minimum_questions_per_critical_skill: number
          p_policy_id: string
        }
        Returns: undefined
      }
      schedule_class_tutoring_sessions: {
        Args: {
          p_allocation_ids: Json
          p_class_id: string
          p_end_time: string
          p_location?: string
          p_mode: string
          p_notes?: string
          p_recurrence?: Json
          p_request_id: string
          p_start_date: string
          p_start_time: string
          p_tutor_id: string
        }
        Returns: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          class_id: string | null
          completed_at: string | null
          created_at: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string | null
          id: string
          learner_struggles: string | null
          location: string | null
          max_participants: number
          mode: string
          notes: string | null
          organization_id: string
          payout_override: boolean
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string
          series_id: string | null
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string
          tutor_private_notes: string | null
          tutor_student_allocation_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      schedule_tutoring_sessions: {
        Args: {
          p_allocation_ids: Json
          p_end_time: string
          p_location?: string
          p_mode: string
          p_notes?: string
          p_recurrence?: Json
          p_request_id: string
          p_start_date: string
          p_start_time: string
          p_tutor_id: string
        }
        Returns: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          class_id: string | null
          completed_at: string | null
          created_at: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string | null
          id: string
          learner_struggles: string | null
          location: string | null
          max_participants: number
          mode: string
          notes: string | null
          organization_id: string
          payout_override: boolean
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string
          series_id: string | null
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string
          tutor_private_notes: string | null
          tutor_student_allocation_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      select_independent_practice_question: {
        Args: { p_position: number; p_session: string }
        Returns: undefined
      }
      session_date_pay_period_locked: {
        Args: { p_date: string }
        Returns: boolean
      }
      session_within_allocation_window: {
        Args: {
          p_allowed_days: Json
          p_allowed_time_ranges: Json
          p_date: string
          p_end_date: string
          p_end_time: string
          p_start_date: string
          p_start_time: string
        }
        Returns: boolean
      }
      set_assignment_targets: {
        Args: {
          p_assignment_id: string
          p_class_ids?: string[]
          p_student_ids?: string[]
        }
        Returns: undefined
      }
      set_communication_preferences: {
        Args: {
          p_academic_updates_enabled?: boolean
          p_email_enabled: boolean
          p_marketing_opt_in?: boolean
          p_notes?: string
          p_payment_reminders_enabled: boolean
          p_session_reminders_enabled?: boolean
          p_student_id: string
          p_whatsapp_enabled: boolean
        }
        Returns: string
      }
      set_my_grade9_learning_context: {
        Args: {
          p_focus_skill_code?: string
          p_origin_topic_code?: string
          p_topic_code: string
        }
        Returns: undefined
      }
      set_my_grade9_term1_learning_context: {
        Args: {
          p_focus_skill_code?: string
          p_origin_topic_code?: string
          p_topic_code: string
        }
        Returns: undefined
      }
      set_progress_report_visibility: {
        Args: { p_guardian_visible: boolean; p_report_id: string }
        Returns: {
          created_at: string
          created_by: string | null
          gaps_json: Json
          guardian_visible: boolean
          id: string
          lessons_json: Json
          metrics_json: Json
          objectives_json: Json
          organization_id: string
          pdf_storage_path: string | null
          period_end: string
          period_label: string
          period_start: string
          published_at: string | null
          recommended_actions: string | null
          report_number: string
          results_json: Json
          status: string
          student_id: string
          subjects_json: Json
          summary_comment: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "student_progress_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_my_independent_practice: {
        Args: {
          p_cognitive?: Database["public"]["Enums"]["caps_cognitive_level"]
          p_count: number
          p_difficulty: number
          p_request: string
          p_skill?: string
          p_topic: string
        }
        Returns: string
      }
      start_my_learning_activity: {
        Args: { p_activity_code: string }
        Returns: string
      }
      start_my_learning_assessment: {
        Args: { p_assessment_definition_id: string; p_idempotency_key: string }
        Returns: string
      }
      submit_assignment_submission: {
        Args: {
          p_assignment_id: string
          p_file_url: string
          p_mime_type: string
          p_original_filename: string
          p_size_bytes: number
          p_storage_key: string
          p_submission_id: string
          p_text_answer: string
        }
        Returns: {
          submission_id: string
        }[]
      }
      submit_my_activity_attempt: {
        Args: {
          p_activity_code: string
          p_confidence?: number
          p_hint_ids?: string[]
          p_idempotency_key?: string
          p_question_version_id: string
          p_response: Json
          p_time_spent_seconds?: number
        }
        Returns: {
          attempt_id: string
          attempt_status: Database["public"]["Enums"]["attempt_status"]
        }[]
      }
      submit_my_independent_practice_attempt: {
        Args: {
          p_idempotency_key: string
          p_position: number
          p_practice_session_id: string
          p_question_version_id: string
          p_response: Json
          p_time_spent_seconds: number
        }
        Returns: {
          attempt_id: string
          attempt_status: Database["public"]["Enums"]["attempt_status"]
        }[]
      }
      submit_my_learning_assessment: {
        Args: { p_session_id: string }
        Returns: string
      }
      submit_my_learning_attempt: {
        Args: {
          p_confidence?: number
          p_diagnostic_code: string
          p_hint_ids?: string[]
          p_idempotency_key?: string
          p_question_version_id: string
          p_response: Json
          p_time_spent_seconds?: number
        }
        Returns: {
          attempt_id: string
          attempt_status: Database["public"]["Enums"]["attempt_status"]
        }[]
      }
      submit_my_retention_attempt: {
        Args: {
          p_activity_code: string
          p_confidence?: number
          p_hint_ids?: string[]
          p_idempotency_key?: string
          p_question_version_id: string
          p_response: Json
          p_retention_check_id: string
          p_time_spent_seconds?: number
        }
        Returns: {
          attempt_id: string
          attempt_status: Database["public"]["Enums"]["attempt_status"]
        }[]
      }
      submit_session: {
        Args: { p_session_id: string }
        Returns: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          class_id: string | null
          completed_at: string | null
          created_at: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string | null
          id: string
          learner_struggles: string | null
          location: string | null
          max_participants: number
          mode: string
          notes: string | null
          organization_id: string
          payout_override: boolean
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string
          series_id: string | null
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string
          tutor_private_notes: string | null
          tutor_student_allocation_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_session_report: {
        Args: {
          p_attendance_status: string
          p_homework_assigned: string
          p_learner_struggles: string
          p_session_id: string
          p_student_summary: string
          p_topics_covered: string
          p_tutor_private_notes: string
        }
        Returns: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          class_id: string | null
          completed_at: string | null
          created_at: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string | null
          id: string
          learner_struggles: string | null
          location: string | null
          max_participants: number
          mode: string
          notes: string | null
          organization_id: string
          payout_override: boolean
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string
          series_id: string | null
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string
          tutor_private_notes: string | null
          tutor_student_allocation_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_tutor_application: {
        Args: never
        Returns: {
          availability_notes: string | null
          created_at: string
          experience: string | null
          grades_json: Json
          id: string
          personal_details_json: Json
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          subjects_json: Json
          submitted_at: string | null
          teaching_preferences_json: Json
          tutor_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tutor_applications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_assignment: {
        Args: {
          p_assignment_id: string
          p_attachment_url: string
          p_description: string
          p_due_date: string
          p_grade: string
          p_memo_url: string
          p_rubric_json: Json
          p_status: Database["public"]["Enums"]["assignment_status"]
          p_subject_id: string
          p_title: string
        }
        Returns: {
          allow_late_submissions: boolean
          allow_resubmissions: boolean
          attachment_url: string | null
          available_from: string | null
          client_request_id: string | null
          create_request_fingerprint: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          grade: string | null
          id: string
          memo_url: string | null
          organization_id: string
          revision: number
          rubric_json: Json
          status: Database["public"]["Enums"]["assignment_status"]
          subject_id: string | null
          targeted_distribution: boolean
          title: string
          total_marks: number | null
          work_type: string
        }
        SetofOptions: {
          from: "*"
          to: "assignments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_communication_automation_rule: {
        Args: {
          p_channel_strategy?: string
          p_cooldown_hours?: number
          p_enabled?: boolean
          p_lead_hours?: number
          p_max_reminders_per_entity?: number
          p_rule_key: string
          p_send_window_end_hour?: number
          p_send_window_start_hour?: number
        }
        Returns: {
          category: string
          channel_strategy: string
          cooldown_hours: number
          description: string
          enabled: boolean
          governance_policy_approved: boolean
          lead_hours: number | null
          max_reminders_per_entity: number | null
          message_class: string
          name: string
          requires_human_approval: boolean
          rule_key: string
          send_window_end_hour: number
          send_window_start_hour: number
          timezone: string
          updated_at: string
          updated_by: string | null
          window_tolerance_hours: number | null
        }
        SetofOptions: {
          from: "*"
          to: "communication_automation_rules"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_learning_goal: {
        Args: {
          p_category?: Database["public"]["Enums"]["learning_goal_category"]
          p_current_value?: number
          p_description?: string
          p_due_date?: string
          p_goal_id: string
          p_status?: Database["public"]["Enums"]["learning_goal_status"]
          p_subject?: string
          p_target_value?: number
          p_title?: string
          p_visible_to_student?: boolean
          p_visible_to_tutor?: boolean
        }
        Returns: {
          category: Database["public"]["Enums"]["learning_goal_category"]
          created_at: string
          created_by: string | null
          current_value: number | null
          description: string | null
          due_date: string | null
          id: string
          organization_id: string
          status: Database["public"]["Enums"]["learning_goal_status"]
          student_id: string
          subject: string | null
          target_value: number | null
          title: string
          updated_at: string
          visible_to_student: boolean
          visible_to_tutor: boolean
        }
        SetofOptions: {
          from: "*"
          to: "learning_goals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_learning_video_resource_metadata: {
        Args: {
          p_display_order?: number
          p_resource_id: string
          p_skill_codes?: string[]
          p_youtube_video_id?: string
        }
        Returns: undefined
      }
      update_session: {
        Args: {
          p_date: string
          p_end_time: string
          p_location: string
          p_mode: string
          p_notes: string
          p_session_id: string
          p_start_time: string
        }
        Returns: {
          actual_duration_minutes: number | null
          actual_end_time: string | null
          actual_start_time: string | null
          approved_at: string | null
          approved_by: string | null
          attendance_status: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          class_id: string | null
          completed_at: string | null
          created_at: string
          date: string
          duration_minutes: number
          end_time: string
          homework_assigned: string | null
          id: string
          learner_struggles: string | null
          location: string | null
          max_participants: number
          mode: string
          notes: string | null
          organization_id: string
          payout_override: boolean
          report_review_note: string | null
          rescheduled_at: string | null
          scheduling_status: string
          series_id: string | null
          session_type: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          student_id: string
          student_summary: string | null
          submitted_at: string | null
          sync_key: string | null
          topics_covered: string | null
          tutor_id: string
          tutor_private_notes: string | null
          tutor_student_allocation_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_tutor_application: {
        Args: {
          p_availability_notes: string
          p_experience: string
          p_grades: Json
          p_personal_details: Json
          p_subjects: Json
          p_teaching_preferences: Json
        }
        Returns: {
          availability_notes: string | null
          created_at: string
          experience: string | null
          grades_json: Json
          id: string
          personal_details_json: Json
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          subjects_json: Json
          submitted_at: string | null
          teaching_preferences_json: Json
          tutor_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tutor_applications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      validate_academic_answer: { Args: { p_answer: Json }; Returns: string[] }
      validate_academic_import_row: { Args: { p_row: Json }; Returns: string[] }
      validate_learning_answer_config: {
        Args: { p_config: Json }
        Returns: string[]
      }
      validate_learning_skill_content_for_approval: {
        Args: { p_content_id: string }
        Returns: string[]
      }
      validate_question_version_for_approval: {
        Args: { p_question_version_id: string }
        Returns: string[]
      }
      verify_tutor_document: {
        Args: { p_document_id: string; p_notes: string; p_status: string }
        Returns: {
          document_type: string
          file_size_bytes: number
          id: string
          mime_type: string
          notes: string | null
          original_filename: string
          storage_key: string
          tutor_id: string
          uploaded_at: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "tutor_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      verify_volunteer_log: {
        Args: {
          p_admin_note?: string
          p_log_id: string
          p_status: Database["public"]["Enums"]["volunteer_log_status"]
        }
        Returns: {
          admin_note: string | null
          created_at: string
          event_id: string | null
          evidence_document_id: string | null
          hours: number | null
          id: string
          notes: string | null
          status: Database["public"]["Enums"]["volunteer_log_status"]
          submitted_at: string | null
          tutor_id: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
          volunteered_on: string | null
        }
        SetofOptions: {
          from: "*"
          to: "volunteer_logs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      void_adjustment: {
        Args: { p_adjustment_id: string; p_reason: string }
        Returns: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string
          id: string
          pay_period_id: string
          reason: string
          related_session_id: string | null
          status: Database["public"]["Enums"]["adjustment_status"]
          tutor_id: string
          type: Database["public"]["Enums"]["adjustment_type"]
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "adjustments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      adjustment_status: "draft" | "approved"
      adjustment_type: "bonus" | "correction" | "penalty"
      assignment_status: "draft" | "published" | "closed" | "archived"
      attempt_independence: "independent" | "assisted"
      attempt_status: "submitted" | "evaluated" | "voided"
      baseline_source_type: "manual" | "uploaded" | "generated" | "diagnostic"
      calculator_policy:
        | "not_applicable"
        | "not_allowed"
        | "allowed"
        | "required"
      caps_cognitive_level:
        | "knowledge"
        | "routine"
        | "complex"
        | "problem_solving"
      community_moderation_state: "visible" | "flagged"
      community_question_status: "open" | "resolved" | "closed"
      curriculum_source_tier:
        | "DBE"
        | "approved_external"
        | "Odysseus_authored"
        | "AI_draft"
      evidence_context: "formative" | "formal_caps_assessment"
      intervention_type:
        | "worked_example"
        | "faded_example"
        | "contrasting_examples"
        | "guided_practice"
        | "error_analysis"
        | "prerequisite_remediation"
        | "interleaved_practice"
        | "retrieval_practice"
        | "representation_translation"
      invoice_line_type: "session" | "adjustment"
      invoice_status: "draft" | "issued" | "paid"
      learning_activity_stage_type:
        | "retrieval_warm_up"
        | "entry_probe"
        | "prerequisite_check"
        | "worked_example"
        | "faded_example"
        | "guided_practice"
        | "independent_practice"
        | "error_analysis"
        | "interleaved_review"
        | "exit_check"
        | "delayed_retrieval"
      learning_goal_category:
        | "academic"
        | "attendance"
        | "assignment"
        | "career"
        | "intervention"
      learning_goal_status: "active" | "completed" | "paused" | "cancelled"
      mastery_state:
        | "unassessed"
        | "emerging"
        | "developing"
        | "secure"
        | "retained"
      math_representation:
        | "symbolic"
        | "graphical"
        | "tabular"
        | "verbal"
        | "diagrammatic"
      misconception_state: "suspected" | "confirmed" | "resolved"
      org_member_role:
        | "coordinator"
        | "tutor"
        | "student"
        | "parent"
        | "partner_viewer"
      organization_type: "direct" | "ngo" | "school" | "community"
      pay_period_status: "open" | "locked"
      payment_status: "pending" | "paid" | "overdue" | "voided"
      privacy_request_type: "access" | "correction" | "deletion"
      question_activity_type:
        | "retrieval"
        | "diagnostic"
        | "worked_example"
        | "faded_example"
        | "guided_practice"
        | "independent_practice"
        | "error_analysis"
        | "representation_translation"
        | "interleaved_review"
        | "investigation"
        | "caps_assessment"
        | "delayed_retention"
      question_review_status:
        | "draft"
        | "in_review"
        | "approved"
        | "rejected"
        | "retired"
      recommendation_decision: "accepted" | "modified" | "rejected"
      recommendation_status:
        | "open"
        | "accepted"
        | "modified"
        | "rejected"
        | "completed"
        | "cancelled"
      record_status:
        | "active"
        | "inactive"
        | "pending"
        | "approved"
        | "suspended"
      session_status: "draft" | "submitted" | "approved" | "rejected"
      submission_status: "not_submitted" | "submitted" | "marked" | "returned"
      user_role: "student" | "tutor" | "admin" | "parent" | "ngo_partner"
      volunteer_event_status: "planned" | "cancelled" | "completed"
      volunteer_log_status: "signed_up" | "submitted" | "verified" | "rejected"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      adjustment_status: ["draft", "approved"],
      adjustment_type: ["bonus", "correction", "penalty"],
      assignment_status: ["draft", "published", "closed", "archived"],
      attempt_independence: ["independent", "assisted"],
      attempt_status: ["submitted", "evaluated", "voided"],
      baseline_source_type: ["manual", "uploaded", "generated", "diagnostic"],
      calculator_policy: [
        "not_applicable",
        "not_allowed",
        "allowed",
        "required",
      ],
      caps_cognitive_level: [
        "knowledge",
        "routine",
        "complex",
        "problem_solving",
      ],
      community_moderation_state: ["visible", "flagged"],
      community_question_status: ["open", "resolved", "closed"],
      curriculum_source_tier: [
        "DBE",
        "approved_external",
        "Odysseus_authored",
        "AI_draft",
      ],
      evidence_context: ["formative", "formal_caps_assessment"],
      intervention_type: [
        "worked_example",
        "faded_example",
        "contrasting_examples",
        "guided_practice",
        "error_analysis",
        "prerequisite_remediation",
        "interleaved_practice",
        "retrieval_practice",
        "representation_translation",
      ],
      invoice_line_type: ["session", "adjustment"],
      invoice_status: ["draft", "issued", "paid"],
      learning_activity_stage_type: [
        "retrieval_warm_up",
        "entry_probe",
        "prerequisite_check",
        "worked_example",
        "faded_example",
        "guided_practice",
        "independent_practice",
        "error_analysis",
        "interleaved_review",
        "exit_check",
        "delayed_retrieval",
      ],
      learning_goal_category: [
        "academic",
        "attendance",
        "assignment",
        "career",
        "intervention",
      ],
      learning_goal_status: ["active", "completed", "paused", "cancelled"],
      mastery_state: [
        "unassessed",
        "emerging",
        "developing",
        "secure",
        "retained",
      ],
      math_representation: [
        "symbolic",
        "graphical",
        "tabular",
        "verbal",
        "diagrammatic",
      ],
      misconception_state: ["suspected", "confirmed", "resolved"],
      org_member_role: [
        "coordinator",
        "tutor",
        "student",
        "parent",
        "partner_viewer",
      ],
      organization_type: ["direct", "ngo", "school", "community"],
      pay_period_status: ["open", "locked"],
      payment_status: ["pending", "paid", "overdue", "voided"],
      privacy_request_type: ["access", "correction", "deletion"],
      question_activity_type: [
        "retrieval",
        "diagnostic",
        "worked_example",
        "faded_example",
        "guided_practice",
        "independent_practice",
        "error_analysis",
        "representation_translation",
        "interleaved_review",
        "investigation",
        "caps_assessment",
        "delayed_retention",
      ],
      question_review_status: [
        "draft",
        "in_review",
        "approved",
        "rejected",
        "retired",
      ],
      recommendation_decision: ["accepted", "modified", "rejected"],
      recommendation_status: [
        "open",
        "accepted",
        "modified",
        "rejected",
        "completed",
        "cancelled",
      ],
      record_status: ["active", "inactive", "pending", "approved", "suspended"],
      session_status: ["draft", "submitted", "approved", "rejected"],
      submission_status: ["not_submitted", "submitted", "marked", "returned"],
      user_role: ["student", "tutor", "admin", "parent", "ngo_partner"],
      volunteer_event_status: ["planned", "cancelled", "completed"],
      volunteer_log_status: ["signed_up", "submitted", "verified", "rejected"],
    },
  },
} as const
