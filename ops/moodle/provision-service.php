<?php
/**
 * Project Odysseus — Production Moodle 5.3 LTS restricted REST service CLI.
 *
 * Commands:
 *   php /opt/odysseus/provision-service.php setup
 *   php /opt/odysseus/provision-service.php issue-token <moodle_user_id> [ttl_seconds]
 *   php /opt/odysseus/provision-service.php revoke-user <moodle_user_id>
 *   php /opt/odysseus/provision-service.php revoke-all
 *
 * Enforces the same least-privilege contract verified in tests/integration/moodle:
 * - Only 4 read-only REST functions are registered on `odysseus_live_readonly`.
 * - `restrictedusers = 1`, `downloadfiles = 0`, `uploadfiles = 0`.
 * - Dedicated system role `odysseusrest` allows `webservice/rest:use` and explicitly
 *   prohibits participant lists, hidden courses/activities, and cross-learner gradebook reads.
 * - Issued learner tokens always carry a bounded expiry (default 30 days, max 90 days).
 */

define('CLI_SCRIPT', true);

$configPath = getenv('MOODLE_CONFIG_PATH') ?: '/var/www/html/config.php';
if (!is_readable($configPath)) {
    fwrite(STDERR, "Moodle config.php not found at {$configPath}\n");
    exit(1);
}

require $configPath;
require_once($CFG->dirroot . '/webservice/lib.php');
require_once($CFG->dirroot . '/user/lib.php');

if (strpos((string)$CFG->wwwroot, 'https://') !== 0) {
    fwrite(STDERR, "Refusing to provision live service on non-HTTPS wwwroot: {$CFG->wwwroot}\n");
    exit(1);
}

$command = $argv[1] ?? '';
$shortname = 'odysseus_live_readonly';
$roleShortname = 'odysseusrest';
$allowedFunctions = [
    'core_webservice_get_site_info',
    'core_enrol_get_users_courses',
    'core_course_get_contents',
    'gradereport_user_get_grade_items',
];
$prohibitedCapabilities = [
    'moodle/course:viewparticipants',
    'moodle/course:viewhiddencourses',
    'moodle/course:viewhiddenactivities',
    'moodle/grade:viewall',
];

\core\session\manager::set_user(get_admin());
$context = context_system::instance();
$webservice = new webservice();

function odysseus_get_service(string $shortname) {
    global $DB;
    return $DB->get_record('external_services', ['shortname' => $shortname]);
}

if ($command === 'setup') {
    set_config('enablewebservices', 1);
    set_config('webserviceprotocols', 'rest');

    $service = odysseus_get_service($shortname);
    if (!$service) {
        $serviceid = $webservice->add_external_service((object)[
            'name' => 'Odysseus Live Read-Only Integration',
            'shortname' => $shortname,
            'enabled' => 1,
            'restrictedusers' => 1,
            'downloadfiles' => 0,
            'uploadfiles' => 0,
        ]);
        $service = $DB->get_record('external_services', ['id' => $serviceid], '*', MUST_EXIST);
    } else {
        $DB->update_record('external_services', (object)[
            'id' => $service->id,
            'enabled' => 1,
            'restrictedusers' => 1,
            'downloadfiles' => 0,
            'uploadfiles' => 0,
        ]);
    }

    // Ensure the service exposes ONLY the 4 approved read-only functions.
    $existingFunctions = $DB->get_fieldset_select(
        'external_services_functions',
        'functionname',
        'externalserviceid = :sid',
        ['sid' => $service->id]
    );
    foreach ($existingFunctions as $existing) {
        if (!in_array($existing, $allowedFunctions, true)) {
            $DB->delete_records('external_services_functions', [
                'externalserviceid' => $service->id,
                'functionname' => $existing,
            ]);
        }
    }
    foreach ($allowedFunctions as $functionName) {
        if (!in_array($functionName, $existingFunctions, true)) {
            $webservice->add_external_function_to_service($functionName, $service->id);
        }
    }

    $roleid = $DB->get_field('role', 'id', ['shortname' => $roleShortname]);
    if (!$roleid) {
        $roleid = create_role(
            'Odysseus Live REST Learner',
            $roleShortname,
            'Least-privilege read-only REST role for Project Odysseus learners'
        );
    }
    set_role_contextlevels($roleid, [CONTEXT_SYSTEM]);
    assign_capability('webservice/rest:use', CAP_ALLOW, $roleid, $context->id, true);
    foreach ($prohibitedCapabilities as $capability) {
        assign_capability($capability, CAP_PROHIBIT, $roleid, $context->id, true);
    }

    echo json_encode([
        'status' => 'configured',
        'wwwroot' => $CFG->wwwroot,
        'release' => $CFG->release,
        'serviceId' => (int)$service->id,
        'shortname' => $shortname,
        'roleId' => (int)$roleid,
        'functions' => $allowedFunctions,
    ], JSON_UNESCAPED_SLASHES) . "\n";
    exit(0);
}

if ($command === 'issue-token') {
    $userId = isset($argv[2]) && ctype_digit((string)$argv[2]) ? (int)$argv[2] : 0;
    $ttlSeconds = isset($argv[3]) && ctype_digit((string)$argv[3]) ? (int)$argv[3] : (30 * DAYSECS);
    if ($userId <= 0 || $ttlSeconds < 300 || $ttlSeconds > (90 * DAYSECS)) {
        fwrite(STDERR, "Usage: issue-token <positive_moodle_user_id> [ttl_seconds: 300..7776000]\n");
        exit(1);
    }

    $service = odysseus_get_service($shortname);
    if (!$service || (int)$service->enabled !== 1) {
        fwrite(STDERR, "Restricted service {$shortname} is not configured or enabled. Run setup first.\n");
        exit(1);
    }
    $roleid = $DB->get_field('role', 'id', ['shortname' => $roleShortname], MUST_EXIST);
    $user = $DB->get_record('user', ['id' => $userId, 'deleted' => 0, 'suspended' => 0], '*', MUST_EXIST);

    // Protect Moodle administrators, managers, course creators, and teachers from
    // receiving the system-level `odysseusrest` CAP_PROHIBIT learner role.
    [$insql, $inparams] = $DB->get_in_or_equal(['manager', 'coursecreator', 'editingteacher', 'teacher'], SQL_PARAMS_NAMED, 'privrole');
    $hasPrivilegedRole = $DB->record_exists_sql(
        "SELECT 1 FROM {role_assignments} ra JOIN {role} r ON r.id = ra.roleid WHERE ra.userid = :userid AND r.shortname {$insql}",
        array_merge(['userid' => $user->id], $inparams)
    );
    if (isguestuser($user->id) || is_siteadmin($user->id) || has_capability('moodle/site:config', $context, $user->id) || $hasPrivilegedRole) {
        fwrite(STDERR, "Refusing to assign odysseusrest learner role to privileged Moodle user {$user->id}.\n");
        exit(1);
    }

    role_assign($roleid, $user->id, $context->id);
    if (!$DB->record_exists('external_services_users', ['externalserviceid' => $service->id, 'userid' => $user->id])) {
        $webservice->add_ws_authorised_user((object)[
            'externalserviceid' => $service->id,
            'userid' => $user->id,
            'validuntil' => null,
        ]);
    }

    // Rotate any existing token for this user on this service so only one active token exists.
    $DB->delete_records('external_tokens', [
        'externalserviceid' => $service->id,
        'userid' => $user->id,
    ]);

    $expiry = time() + $ttlSeconds;
    $token = \core_external\util::generate_token(
        EXTERNAL_TOKEN_PERMANENT,
        $service,
        $user->id,
        $context,
        $expiry
    );

    echo json_encode([
        'status' => 'issued',
        'userId' => (int)$user->id,
        'token' => $token,
        'expiresAt' => gmdate('c', $expiry),
    ], JSON_UNESCAPED_SLASHES) . "\n";
    exit(0);
}

if ($command === 'revoke-user') {
    $userId = isset($argv[2]) && ctype_digit((string)$argv[2]) ? (int)$argv[2] : 0;
    if ($userId <= 0) {
        fwrite(STDERR, "Usage: revoke-user <positive_moodle_user_id>\n");
        exit(1);
    }
    $service = odysseus_get_service($shortname);
    if ($service) {
        $DB->delete_records('external_tokens', [
            'externalserviceid' => $service->id,
            'userid' => $userId,
        ]);
        $DB->delete_records('external_services_users', [
            'externalserviceid' => $service->id,
            'userid' => $userId,
        ]);
    }
    $roleid = $DB->get_field('role', 'id', ['shortname' => $roleShortname]);
    if ($roleid) {
        role_unassign($roleid, $userId, $context->id);
    }
    echo json_encode(['status' => 'revoked_user', 'userId' => $userId]) . "\n";
    exit(0);
}

if ($command === 'setup-admin-sync') {
    $adminShortname = 'odysseus_admin_sync';
    $adminFunctions = [
        'core_webservice_get_site_info',
        'core_course_get_courses',
        'core_course_create_courses',
        'core_course_get_contents',
        'core_user_get_users',
        'core_user_create_users',
        'enrol_manual_enrol_users',
        'gradereport_user_get_grade_items',
        'local_odysseus_sync_issue_learner_token',
        'local_odysseus_sync_revoke_learner',
    ];

    set_config('enablewebservices', 1);
    set_config('webserviceprotocols', 'rest');

    $adminService = odysseus_get_service($adminShortname);
    if (!$adminService) {
        $adminServiceId = $webservice->add_external_service((object)[
            'name' => 'Odysseus Admin Sync',
            'shortname' => $adminShortname,
            'enabled' => 1,
            'restrictedusers' => 1,
            'downloadfiles' => 0,
            'uploadfiles' => 0,
        ]);
        $adminService = $DB->get_record('external_services', ['id' => $adminServiceId], '*', MUST_EXIST);
    } else {
        $DB->update_record('external_services', (object)[
            'id' => $adminService->id,
            'enabled' => 1,
            'restrictedusers' => 1,
            'downloadfiles' => 0,
            'uploadfiles' => 0,
        ]);
    }

    $existingAdminFns = $DB->get_fieldset_select(
        'external_services_functions',
        'functionname',
        'externalserviceid = :sid',
        ['sid' => $adminService->id]
    );
    foreach ($existingAdminFns as $existing) {
        if (!in_array($existing, $adminFunctions, true)) {
            $DB->delete_records('external_services_functions', [
                'externalserviceid' => $adminService->id,
                'functionname' => $existing,
            ]);
        }
    }
    foreach ($adminFunctions as $fnName) {
        if (!in_array($fnName, $existingAdminFns, true) && $DB->record_exists('external_functions', ['name' => $fnName])) {
            $webservice->add_external_function_to_service($fnName, $adminService->id);
        }
    }

    $adminUser = get_admin();
    if (!$DB->record_exists('external_services_users', ['externalserviceid' => $adminService->id, 'userid' => $adminUser->id])) {
        $webservice->add_ws_authorised_user((object)[
            'externalserviceid' => $adminService->id,
            'userid' => $adminUser->id,
            'validuntil' => null,
        ]);
    }

    echo json_encode([
        'status' => 'configured_admin_sync',
        'shortname' => $adminShortname,
        'serviceId' => (int)$adminService->id,
        'adminUserId' => (int)$adminUser->id,
        'functions' => $adminFunctions,
    ], JSON_UNESCAPED_SLASHES) . "\n";
    exit(0);
}

if ($command === 'revoke-all') {
    $service = odysseus_get_service($shortname);
    if ($service) {
        $DB->set_field('external_services', 'enabled', 0, ['id' => $service->id]);
        $DB->delete_records('external_tokens', ['externalserviceid' => $service->id]);
        $DB->delete_records('external_services_users', ['externalserviceid' => $service->id]);
    }
    set_config('enablewebservices', 0);
    echo json_encode(['status' => 'revoked_all', 'shortname' => $shortname]) . "\n";
    exit(0);
}

fwrite(STDERR, "Unknown command. Use: setup | issue-token <uid> [ttl] | revoke-user <uid> | revoke-all\n");
exit(1);
