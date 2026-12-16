<?php
// php tests/cases.php unlabeled|people — shared expectations with tests/cases.cjs.
if (PHP_SAPI !== 'cli') exit;
define('ABSPATH', __DIR__);
require __DIR__.'/../plugin/redaksi-id/Filter.php';
$set = $argv[1] ?? 'unlabeled';
$people = $set === 'people';
$failed = 0;
$cases = json_decode(file_get_contents(__DIR__."/$set.json"), true, 8, JSON_THROW_ON_ERROR);
foreach ($cases as [$in, $want]) {
    $filter = new RedaksiID\Filter(false, $people);
    $got = $filter->redact($in);
    if ($got !== $want) { $failed++; echo "FAIL: $in => $got (harusnya $want)\n"; }
    elseif ($filter->restore($got) !== $in) { $failed++; echo "FAIL restore: $in\n"; }
}
echo count($cases) - $failed, '/', count($cases), " PHP $set\n";
exit($failed ? 1 : 0);
