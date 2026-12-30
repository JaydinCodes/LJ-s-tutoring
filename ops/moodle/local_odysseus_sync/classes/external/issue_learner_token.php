<?php
namespace local_odysseus_sync\external;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/webservice/lib.php');

use context_system;
use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_single_structure;
use core_external\external_value;
use core_external\util as external_util;
use moodle_exception;
use webservice;

class issue_learner_token extends external_api {
    private const PRIVILEGED_ROLE_SHORTNAMES = [
        'manager',
        'coursecreator',
        'editingteacher',
        'teacher',
    ];

    public static function is_privileged_user(int $userid, context_system $context): bool {
        global $DB;

        if ($userid <= 0 || isguestuser($userid) || is_siteadmin($userid)) {
            return true;
        }
        if (has_capability('moodle/site:config', $context, $userid)) {
            return true;
        }

        [$insql, $inparams] = $DB->get_in_or_equal(self::PRIVILEGED_ROLE_SHORTNAMES, SQL_PARAMS_NAMED, 'privrole');
        $params = array_merge(['userid' => $userid], $inparams);
        $sql = "SELECT 1
                  FROM {role_assignments} ra
                  JOIN {role} r ON r.id = ra.roleid
                 WHERE ra.userid = :userid
                   AND r.shortname {$insql}";
        return $DB->record_exists_sql($sql, $params);
    }

    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'userid' => new external_value(PARAM_INT, 'Positive Moodle user ID'),
            'ttlseconds' => new external_value(PARAM_INT, 'Token lifetime in seconds (300..7776000)', VALUE_DEFAULT, 2592000),
        ]);
    }

    public static function execute(int $userid, int $ttlseconds = 2592000): array {
        global $DB;
        $params = self::validate_parameters(self::execute_parameters(), [
            'userid' => $userid,
            'ttlseconds' => $ttlseconds,
        ]);

        $context = context_system::instance();
        self::validate_context($context);
        require_capability('moodle/site:config', $context);

        $uid = (int)$params['userid'];
        $ttl = (int)$params['ttlseconds'];
        if ($uid <= 0 || $ttl < 300 || $ttl > (90 * DAYSECS)) {
            throw new moodle_exception('invalidparameter', 'debug');
        }

        $service = $DB->get_record('external_services', ['shortname' => 'odysseus_live_readonly', 'enabled' => 1], '*', MUST_EXIST);
        $roleid = $DB->get_field('role', 'id', ['shortname' => 'odysseusrest'], MUST_EXIST);
        $user = $DB->get_record('user', ['id' => $uid, 'deleted' => 0, 'suspended' => 0], '*', MUST_EXIST);

        // Protect Moodle administrators, managers, course creators, and teachers from
        // receiving the system-level `odysseusrest` CAP_PROHIBIT learner role.
        if (self::is_privileged_user((int)$user->id, $context)) {
            throw new moodle_exception('cannotassignprivilegeduser', 'local_odysseus_sync');
        }

        set_role_contextlevels($roleid, [CONTEXT_SYSTEM]);
        role_assign($roleid, $user->id, $context->id);

        $webservice = new webservice();
        if (!$DB->record_exists('external_services_users', ['externalserviceid' => $service->id, 'userid' => $user->id])) {
            $webservice->add_ws_authorised_user((object)[
                'externalserviceid' => $service->id,
                'userid' => $user->id,
                'validuntil' => null,
            ]);
        }

        $DB->delete_records('external_tokens', [
            'externalserviceid' => $service->id,
            'userid' => $user->id,
        ]);

        $expiry = time() + $ttl;
        $token = external_util::generate_token(EXTERNAL_TOKEN_PERMANENT, $service, $user->id, $context, $expiry);

        return [
            'userid' => (int)$user->id,
            'token' => $token,
            'expiresat' => gmdate('c', $expiry),
        ];
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'userid' => new external_value(PARAM_INT, 'Moodle user ID'),
            'token' => new external_value(PARAM_ALPHANUM, 'Read-only REST token'),
            'expiresat' => new external_value(PARAM_TEXT, 'ISO-8601 expiry timestamp'),
        ]);
    }
}
