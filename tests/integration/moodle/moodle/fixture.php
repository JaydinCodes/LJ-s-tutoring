<?php
define('CLI_SCRIPT', true);
require '/var/www/html/config.php';
require_once($CFG->dirroot . '/webservice/lib.php');
require_once($CFG->dirroot . '/user/lib.php');
require_once($CFG->dirroot . '/course/lib.php');
require_once($CFG->dirroot . '/course/modlib.php');
require_once($CFG->libdir . '/gradelib.php');

if ($CFG->wwwroot !== 'http://moodle' || $CFG->dbhost !== 'moodledb' || !getenv('FIXTURE_MOODLE_ADMIN')) {
    throw new RuntimeException('Expected isolated Moodle only');
}
\core\session\manager::set_user(get_admin());
$shortname = 'odysseus_sandbox';
$context = context_system::instance();
$webservice = new webservice();
$service = $DB->get_record('external_services', ['shortname' => $shortname]);

if ($argv[1] === 'revoke') {
    if ($service) {
        $DB->set_field('external_services', 'enabled', 0, ['id' => $service->id]);
        $DB->delete_records('external_tokens', ['externalserviceid' => $service->id]);
        $DB->delete_records('external_services_users', ['externalserviceid' => $service->id]);
    }
    set_config('enablewebservices', 0);
    if ($service && ($DB->record_exists('external_tokens', ['externalserviceid' => $service->id]) ||
            $DB->get_field('external_services', 'enabled', ['id' => $service->id]))) {
        throw new RuntimeException('Revocation failed');
    }
    echo 'revoked';
    exit;
}

$manual = enrol_get_plugin('manual');
if ($argv[1] === 'suspend') {
    $course = $DB->get_record('course', ['shortname' => 'sandbox-alfa'], '*', MUST_EXIST);
    $user = $DB->get_record('user', ['username' => 'sandbox-alfa'], '*', MUST_EXIST);
    $instance = $DB->get_record('enrol', ['courseid' => $course->id, 'enrol' => 'manual'], '*', MUST_EXIST);
    $manual->update_user_enrol($instance, $user->id, ENROL_USER_SUSPENDED);
    echo 'suspended';
    exit;
}
if ($argv[1] !== 'seed' || $service) {
    throw new RuntimeException('Seed requires a fresh site');
}
set_config('enablewebservices', 1);
set_config('webserviceprotocols', 'rest');
$serviceid = $webservice->add_external_service((object)[
    'name' => 'Odysseus local course proof', 'shortname' => $shortname, 'enabled' => 1,
    'restrictedusers' => 1, 'downloadfiles' => 0, 'uploadfiles' => 0,
]);
$service = $DB->get_record('external_services', ['id' => $serviceid], '*', MUST_EXIST);
foreach (['core_webservice_get_site_info', 'core_enrol_get_users_courses', 'core_course_get_contents', 'gradereport_user_get_grade_items'] as $name) {
    $webservice->add_external_function_to_service($name, $serviceid);
}
$role = create_role('Sandbox REST access', 'sandboxrest', 'For the isolated course proof');
assign_capability('webservice/rest:use', CAP_ALLOW, $role, $context->id);
foreach (['moodle/course:viewparticipants', 'moodle/course:viewhiddencourses', 'moodle/course:viewhiddenactivities', 'moodle/grade:viewall'] as $capability) {
    assign_capability($capability, CAP_PROHIBIT, $role, $context->id);
}
$studentrole = $DB->get_field('role', 'id', ['shortname' => 'student'], MUST_EXIST);
$expiry = time() + HOURSECS;
$learners = [];
foreach (['alfa', 'bravo', 'peer'] as $key) {
    $id = user_create_user((object)[
        'username' => 'sandbox-' . $key, 'firstname' => 'Fictional', 'lastname' => ucfirst($key),
        'password' => random_string(40) . 'Aa9!', 'email' => $key . '@example.test',
        'auth' => 'manual', 'confirmed' => 1, 'mnethostid' => $CFG->mnet_localhost_id,
    ]);
    role_assign($role, $id, $context);
    // Expiry belongs to the token. This restricted service membership lasts until teardown.
    $webservice->add_ws_authorised_user((object)[
        'externalserviceid' => $serviceid, 'userid' => $id, 'validuntil' => null,
    ]);
    $learners[$key] = [
        'userId' => (int)$id,
        'token' => \core_external\util::generate_token(EXTERNAL_TOKEN_PERMANENT, $service, $id, $context, $expiry),
    ];
}
$classes = [];
$readings = [];
$levelGuides = [];
$gradeItems = [];
foreach (['alfa', 'bravo', 'hidden', 'extra', 'unmapped'] as $key) {
    $course = create_course((object)[
        'category' => 1, 'shortname' => 'sandbox-' . $key, 'visible' => (int)($key !== 'hidden'),
        'fullname' => in_array($key, ['alfa', 'bravo']) ? 'Grade 9 Mathematics' : 'Fixture ' . $key,
    ]);
    $instance = $DB->get_record('enrol', ['courseid' => $course->id, 'enrol' => 'manual'], '*', MUST_EXIST);
    $owner = $key === 'bravo' ? 'bravo' : 'alfa';
    $manual->enrol_user($instance, $learners[$owner]['userId'], $studentrole);
    if ($key === 'alfa') {
        $manual->enrol_user($instance, $learners['peer']['userId'], $studentrole);
    }
    if ($key === 'alfa') {
        // Use real text-and-media activities. Keep the reviewed copy outside the web root.
        $notes = json_decode(file_get_contents(__DIR__ . '/notes.json'), true, 512, JSON_THROW_ON_ERROR);
        $notes['hidden'] = 'Hidden note';
        $notes['unmapped'] = 'Unmapped note';
        $moduleid = $DB->get_field('modules', 'id', ['name' => 'label'], MUST_EXIST);
        $sectionid = $DB->get_field('course_sections', 'id', ['course' => $course->id, 'section' => 0], MUST_EXIST);
        foreach ($notes as $subtopic => $text) {
            $activity = add_moduleinfo((object)[
                'module' => $moduleid, 'modulename' => 'label', 'name' => $subtopic,
                'section' => 0, 'visible' => (int)($subtopic !== 'hidden'),
                'intro' => $text, 'introformat' => FORMAT_HTML, 'completion' => COMPLETION_DISABLED,
            ], $course);
            if ($subtopic !== 'unmapped') {
                $readings[] = ['section' => (int)$sectionid, 'module' => (int)$activity->coursemodule,
                    'subtopic' => $subtopic, 'text' => $text];
            }
        }
        $guides = json_decode(file_get_contents(__DIR__ . '/level-guides.json'), true, 512, JSON_THROW_ON_ERROR);
        foreach ($guides as $index => $guide) {
            $activity = add_moduleinfo((object)[
                'module' => $moduleid, 'modulename' => 'label',
                'name' => $guide['subtopic'] . '-l' . $guide['level'],
                'section' => 0, 'visible' => 1,
                'intro' => $guide['prompt'], 'introformat' => FORMAT_HTML, 'completion' => COMPLETION_DISABLED,
            ], $course);
            $levelGuides[] = [
                'section' => (int)$sectionid,
                'module' => (int)$activity->coursemodule,
                'topicCode' => $guide['topicCode'],
                'subtopic' => $guide['subtopic'],
                'level' => (int)$guide['level'],
                'prompt' => $guide['prompt'],
            ];
        }
        $grades = json_decode(file_get_contents(__DIR__ . '/gradebook.json'), true, 512, JSON_THROW_ON_ERROR);
        $grades[] = [
            'key' => 'hidden-item', 'title' => 'Hidden grade item',
            'marksObtained' => 19, 'marksAvailable' => 20,
            'marksReleased' => true, 'feedbackReleased' => true, 'feedback' => 'Hidden', 'hidden' => true,
        ];
        $grades[] = [
            'key' => 'unmapped-item', 'title' => 'Unmapped grade item',
            'marksObtained' => 17, 'marksAvailable' => 20,
            'marksReleased' => true, 'feedbackReleased' => true, 'feedback' => 'Unmapped', 'unmapped' => true,
        ];
        foreach ($grades as $entry) {
            $gradeitem = new grade_item([
                'courseid' => $course->id,
                'itemtype' => 'manual',
                'itemname' => $entry['title'],
                'gradetype' => GRADE_TYPE_VALUE,
                'grademax' => (float)$entry['marksAvailable'],
                'grademin' => 0,
                'hidden' => !empty($entry['hidden']) ? 1 : 0,
            ], false);
            $gradeitem->insert('sandbox');
            $gradeitem->update_final_grade(
                $learners['alfa']['userId'],
                (float)$entry['marksObtained'],
                'sandbox',
                $entry['feedback'],
                FORMAT_PLAIN,
            );
            if (empty($entry['unmapped'])) {
                $gradeItems[] = [
                    'itemId' => (int)$gradeitem->id,
                    'title' => $entry['title'],
                    'marksReleased' => (bool)$entry['marksReleased'],
                    'feedbackReleased' => (bool)$entry['feedbackReleased'],
                    'reviewedFeedback' => $entry['feedback'],
                ];
            }
        }
    }
    $coursecontext = context_course::instance($course->id);
    if (has_capability('moodle/course:viewparticipants', $coursecontext, $learners[$owner]['userId']) ||
            has_capability('moodle/course:viewhiddencourses', $coursecontext, $learners[$owner]['userId']) ||
            has_capability('moodle/grade:viewall', $coursecontext, $learners[$owner]['userId'])) {
        throw new RuntimeException('Unexpected Moodle learner capability');
    }
    if ($key !== 'unmapped') {
        $classes[$key] = (int)$course->id;
    }
}
echo json_encode(compact('learners', 'classes', 'readings', 'levelGuides', 'gradeItems'), JSON_THROW_ON_ERROR);
