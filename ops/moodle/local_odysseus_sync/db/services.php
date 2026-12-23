<?php
defined('MOODLE_INTERNAL') || die();

$functions = [
    'local_odysseus_sync_issue_learner_token' => [
        'classname'    => 'local_odysseus_sync\external\issue_learner_token',
        'description'  => 'Authorise a learner on the read-only Odysseus service and issue a bounded-expiry token.',
        'type'         => 'write',
        'capabilities' => 'moodle/site:config',
    ],
    'local_odysseus_sync_revoke_learner' => [
        'classname'    => 'local_odysseus_sync\external\revoke_learner',
        'description'  => 'Revoke a learner token and remove read-only service access.',
        'type'         => 'write',
        'capabilities' => 'moodle/site:config',
    ],
];
