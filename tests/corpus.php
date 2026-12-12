<?php
if (PHP_SAPI !== 'cli') exit;
define('ABSPATH', __DIR__);
require __DIR__.'/../plugin/redaksi-id/Filter.php';
use RedaksiID\Filter;

function verify($result, $message) { if (!$result) throw new RuntimeException($message); }
$corpus=[];
for ($i=0;$i<160;$i++) {
    $phone = ['0812 3334 ', '+62 811-2222-', '628129082', '0812-3456-'][$i%4] . sprintf('%04d', $i);
    $day=($i%28)+1+40*($i%2);
    $nik=sprintf('%s%02d%02d%02d%04d',['317101','327301','110101','317102'][$i%4],$day,$i%12+1,$i%99,$i+1);
    $tax=$i%2?sprintf('01.234.567.8-901.%03d',$i):sprintf('0123456789012%03d',$i);
    $mail=sprintf('peserta.%s+uji%d@example.%s',$i%4,$i,['org','test','co.id','com'][$i%4]);
    $base=sprintf('41111111000%04d',$i);
    $sum=0;
    for($j=0;$j<15;$j++) { $d=$base[$j]*($j%2===0?2:1); $sum+=($d>9?$d-9:$d); }
    $card=$base.((10-$sum%10)%10);
    if ($i%2) $card=implode(' ',str_split($card,4));
    foreach (['HP'=>$phone,'NIK'=>$nik,'EMAIL'=>$mail,'NPWP'=>$tax,'KARTU'=>$card] as $kind=>$value) {
        $line=sprintf(['Tolong cek %s %s.','Data %s saya %s, sudah benar?','Halaman %s (%s) gagal dimuat.','Perbarui %s %s sekarang.'][$i%4],$kind,$value);
        $corpus[]=[$line,$kind,$value];
    }
}
for($i=0;$i<200;$i++) {
    $corpus[]=[sprintf(['Pesanan 230%05d, total Rp100.000.', 'Rapat 17-10-2026 jam 10.00, ruang %d.', 'Kode referensi %d dan 12345678901.', 'Pesan dari admin@localhost ke unit %d.','Kartu dummy tidak valid 4111 1111 1111 1112, uji %d.'][$i%5],$i), null,null];
}
$tp=$fp=$fn=[];
foreach ($corpus as [$line,$kind,$value]) {
    $filter=new Filter();
    $result=$filter->redact($line);
    verify($filter->restore($result)===$line,'Round trip failed');
    $found=array_key_first($filter->counts());
    if ($found!==null && $kind===$found && $result===str_replace($value,"[{$kind}_1]",$line)) {
        $tp[$kind]=($tp[$kind]??0)+1;
    } else {
        if ($found) $fp[$found]=($fp[$found]??0)+1;
        if ($kind) $fn[$kind]=($fn[$kind]??0)+1;
    }
}
echo count($corpus)," synthetic sentences. ", json_encode(compact('tp','fp','fn')),"\n";
$precision=array_sum($tp)/max(1,array_sum($tp)+array_sum($fp));
verify($precision>=.9,'precision');
foreach (['NIK','HP','EMAIL'] as $k) verify(($tp[$k]??0)/160>=.95,'recall '.$k);
$f=new Filter();
$data=(object)['text'=>'[EMAIL_1] tes@example.test tes@example.test','nested'=>[(object)['x'=>'dua@example.test']],'options'=>(object)[],'api_key'=>'mock@example.test'];
$input=json_encode($data);
$out=$f->body($input);
verify(str_contains($out,'[EMAIL_1] [EMAIL_2] [EMAIL_2]') && str_contains($out,'[EMAIL_3]') && str_contains($out,'mock@example.test'),'tokens');
verify($f->body($out,true)===$input,'JSON shape');
foreach (['3171013102990001','3171017102990001','9999990101010001'] as $invalid) verify(!str_contains((new Filter)->redact($invalid),'[NIK_'),'date/region');
verify((new Filter)->redact('3171016902000001')==='[NIK_1]','Leap day');
echo "PASS. Synthetic benchmark only.\n";
