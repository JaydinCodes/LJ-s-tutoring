<?php
// Local Docker fixture only. Database secrets are supplied to this container at runtime.
unset($CFG);
global $CFG;
$CFG = new stdClass();
$CFG->dbtype = 'pgsql';
$CFG->dblibrary = 'native';
$CFG->dbhost = 'moodledb';
$CFG->dbname = 'moodle';
$CFG->dbuser = 'moodle';
$CFG->dbpass = getenv('FIXTURE_MOODLE_PASSWORD');
$CFG->prefix = 'mdl_';
$CFG->dboptions = ['dbpersist' => false, 'dbport' => 5432];
$CFG->wwwroot = 'http://moodle';
$CFG->dataroot = '/var/www/moodledata';
$CFG->noemailever = true;
$CFG->directorypermissions = 02770;
$CFG->debugdisplay = false;

require_once(__DIR__ . '/lib/setup.php');
