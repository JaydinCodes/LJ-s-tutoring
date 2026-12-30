<?php
namespace local_odysseus_sync\external;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/user/lib.php');
require_once($CFG->libdir . '/enrollib.php');

use context_system;
use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_single_structure;
use core_external\external_value;
use moodle_exception;

class revoke_learner extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'userid' => new external_value(PARAM_INT, 'Positive Moodle user ID'),
            'suspenduser' => new external_value(PARAM_BOOL, 'Also suspend learner account and unenrol manual courses (POPIA erasure)', VALUE_DEFAULT, false),
        ]);
    }

    public static function execute(int $userid, bool $suspenduser = false): array {
        global $DB;
        $params = self::validate_parameters(self::execute_parameters(), [
            'userid' => $userid,
            'suspenduser' => $suspenduser,
        ]);

        $context = context_system::instance();
        self::validate_context($context);
        require_capability('moodle/site:config', $context);

        $uid = (int)$params['userid'];
        if ($uid <= 0) {
            throw new moodle_exception('invalidparameter', 'debug');
        }

        $suspend = !empty($params['suspenduser']);
        $user = $suspend ? $DB->get_record('user', ['id' => $uid, 'deleted' => 0]) : false;
        if ($user && issue_learner_token::is_privileged_user($uid, $context)) {
            throw new moodle_exception('cannotassignprivilegeduser', 'local_odysseus_sync');
        }

        $service = $DB->get_record('external_services', ['shortname' => 'odysseus_live_readonly']);
        if ($service) {
            $DB->delete_records('external_tokens', [
                'externalserviceid' => $service->id,
                'userid' => $uid,
            ]);
            $DB->delete_records('external_services_users', [
                'externalserviceid' => $service->id,
                'userid' => $uid,
            ]);
        }
        $roleid = $DB->get_field('role', 'id', ['shortname' => 'odysseusrest']);
        if ($roleid) {
            role_unassign($roleid, $uid, $context->id);
        }

        if ($user) {
            // Remove manual enrolments before suspending the account.
            $manual = enrol_get_plugin('manual');
            if ($manual) {
                $enrolments = $DB->get_records_sql(
                    "SELECT e.*
                       FROM {enrol} e
                       JOIN {user_enrolments} ue ON ue.enrolid = e.id
                      WHERE ue.userid = :userid
                        AND e.enrol = 'manual'",
                    ['userid' => $uid]
                );
                foreach ($enrolments as $instance) {
                    $manual->unenrol_user($instance, $uid);
                }
            }

            $DB->delete_records('external_tokens', ['userid' => $uid]);
            if ((int)$user->suspended !== 1) {
                $user->suspended = 1;
                user_update_user($user, false, false);
            }
            \core\session\manager::destroy_user_sessions($uid);
        }

        $privacyconfirmed = false;
        if ($suspend) {
            // An already deleted account also satisfies access revocation on retry.
            $remaining = $DB->get_record('user', ['id' => $uid, 'deleted' => 0], 'id,suspended');
            $privacyconfirmed = !$remaining || (int)$remaining->suspended === 1;
        }

        return ['revoked' => true, 'userid' => $uid, 'privacyconfirmed' => $privacyconfirmed];
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'revoked' => new external_value(PARAM_BOOL, 'True when learner access was revoked'),
            'userid' => new external_value(PARAM_INT, 'Moodle user ID'),
            'privacyconfirmed' => new external_value(PARAM_BOOL, 'True when privacy revocation found the account suspended or deleted'),
        ]);
    }
}
