<?php
namespace local_odysseus_sync\external;

defined('MOODLE_INTERNAL') || die();

use context_system;
use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_single_structure;
use core_external\external_value;

class revoke_learner extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'userid' => new external_value(PARAM_INT, 'Positive Moodle user ID'),
        ]);
    }

    public static function execute(int $userid): array {
        global $DB;
        $params = self::validate_parameters(self::execute_parameters(), ['userid' => $userid]);

        $context = context_system::instance();
        self::validate_context($context);
        require_capability('moodle/site:config', $context);

        $uid = (int)$params['userid'];
        $service = $DB->get_record('external_services', ['shortname' => 'odysseus_live_readonly']);
        if ($service && $uid > 0) {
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
        if ($roleid && $uid > 0) {
            role_unassign($roleid, $uid, $context->id);
        }

        return ['revoked' => true, 'userid' => $uid];
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'revoked' => new external_value(PARAM_BOOL, 'True when learner access was revoked'),
            'userid' => new external_value(PARAM_INT, 'Moodle user ID'),
        ]);
    }
}
