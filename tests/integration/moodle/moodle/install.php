<?php
// Keep the temporary admin password out of command arguments and the application logs.
if (PHP_SAPI !== 'cli' || !getenv('FIXTURE_MOODLE_ADMIN')) {
    exit(1);
}
$argv = [
    '/var/www/html/admin/cli/install_database.php', '--agree-license', '--lang=en',
    '--fullname=Odysseus local proof', '--shortname=Sandbox', '--adminuser=fixtureadmin',
    '--adminemail=admin@example.test', '--adminpass=' . getenv('FIXTURE_MOODLE_ADMIN'),
];
$argc = count($argv);
$_SERVER['argv'] = $argv;
$_SERVER['argc'] = $argc;
require $argv[0];
