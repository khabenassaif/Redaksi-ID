<?php
// Reads a JSON list of lines; prints [base, people] for each, for tests/parity.cjs.
if (PHP_SAPI !== 'cli') exit;
define('ABSPATH', __DIR__);
require __DIR__.'/../plugin/redaksi-id/Filter.php';
$out = [];
foreach (json_decode(stream_get_contents(STDIN), true, 8, JSON_THROW_ON_ERROR) as $line)
    $out[] = [(new RedaksiID\Filter())->redact($line), (new RedaksiID\Filter(false, true))->redact($line)];
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
