<?php
namespace RedaksiID;
defined('ABSPATH') || exit;

/** Port of personContext in dist/names.js. Keep both in step; tests/parity.cjs compares them. */
final class People {
    private const SKIP = '/^(?:Besok|Kemarin|Nanti|Hari|Tadi|Kini|Lalu|Tolong|Hubungi|Mohon|Undang|Temui|Sapa|Bersama|Kepada|Pak|Bu|Bapak|Ibu|Kak|Saudara|Dari|Untuk|Di|Pada|Saya|Nama|Sore|Pagi|Siang|Malam|Setelah|Sebelum|Selamat|Halo|Hai|Tomorrow|Yesterday|Today|Tonight|Later|Please|Contact|Invite|Meet|Ask|Dear|Hello|Hi|Professor|Mr|Ms|Mrs|From|With|At|On|By|To|Call|Email|Thanks|Peserta|Pasien|Mahasiswa|Dosen|Student|Patient|Narasumber|Ketua|Dokter|Presiden|Wakil|Menteri|Gubernur|Bupati|Walikota|Wali|Rektor|Dekan|Direktur|Jenderal|Panglima)$/u';
    private const NON_PERSON = '/^(?:universitas|university|institute|institut|kampus|politeknik|college|school|sekolah|rumah|hotel|kota|kabupaten|jalan|gedung|ruang|provinsi|departemen|laboratorium|kelas|pusat|museum|taman|toko|kantor|kecamatan|fakultas|bank|klinik|daerah|stasiun|tim|komunitas|seminar|rapat|workshop|konferensi|festival|pameran|diskusi|acara|hari|bulan|tahun|jadwal|data|kartu|nomor|surat|judul|dokumen|laporan|buku|tugas|proyek|program|aplikasi|sistem|portal|room|office|city|hospital|clinic|campus|team|project|conference|meeting|group|report|indonesia|senin|selasa|rabu|kamis|jumat|sabtu|minggu|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/u';
    private const PERSONAL = '/^(?:kepada|temui|panggil|hubungi|kontak|undang|bersama|oleh|menemui|sapa|pak|bu|bapak|ibu|kak|saudara|dosen|peserta|pasien|nama|dokter|narasumber|with|contact|invite|meet|ask|call|dear|mr|mrs|ms|professor|patient|student|called|named|name|email|by)$/';
    private const SELF = '/^(?:saya|my|is|ialah)$/';
    private const ACTION = '/^(?:hadir|datang|menulis|mengajar|memimpin|menjawab|bergabung|berbicara|bertanya|menunggu|mengirim|menyerahkan|menghadiri|menandatangani|berangkat|bertugas|memeriksa|meminta|menghubungi|meneliti|duduk|menelepon|attend|attended|arrived|join|joined|speak|spoke|asked|called|sent|replied|teaches|wrote|signed|present|leads|reviewed|approved)$/';
    private const LOCATION = '/^(di|ke|dari|lokasi|at|in|from|near|on|menuju|judul|versi)$/';
    private const TIME = '/^(?:pagi|siang|malam|morning|tonight|tadi|besok|kemarin|hari|nanti|today|yesterday|tomorrow|later)$/';
    private const CANDIDATE = '/(?<![\\p{L}\\p{N}_@\\[])(?:\\p{Lu}[\\p{Ll}\\p{M}’\'-]{1,32})(?:[ \\t]+\\p{Lu}[\\p{Ll}\\p{M}’\'-]{1,32}){1,6}(?![\\p{L}\\p{N}_@])/u';

    /** WordPress polyfills mb_substr but not mb_strtolower on hosts without mbstring. */
    private static function lower(string $text): string {
        return function_exists('mb_strtolower') ? mb_strtolower($text, 'UTF-8') : strtolower($text);
    }

    private static function words(string $text): array {
        return preg_match_all('/\p{L}+/u', self::lower($text), $m) ? $m[0] : [];
    }

    public static function features(string $left, string $candidate, string $right): array {
        $a = self::words($left);
        $b = self::words($right);
        $c = preg_split('/[ \t]+/', self::lower($candidate));
        $before = $a ? end($a) : '';
        $first = $b[0] ?? '';
        $second = $b[1] ?? '';
        $f = ['L:'.$before, 'R:'.$first, 'R2:'.$second, 'n:'.min(3, count($c))];
        foreach ($c as $w) if (preg_match(self::NON_PERSON, $w)) { $f[] = 'topic'; break; }
        if (preg_match(self::PERSONAL, $before)) $f[] = 'personal';
        if (preg_match(self::SELF, $before) && preg_match('/\b(nama|name)\b/i', $left)) $f[] = 'personal';
        if (preg_match(self::ACTION, $first) || preg_match(self::ACTION, $second)) $f[] = 'action';
        if (preg_match(self::LOCATION, $before)) $f[] = 'location';
        if (preg_match(self::TIME, $before)) $f[] = 'time';
        return array_values(array_unique($f));
    }

    private static function person(string $left, string $candidate, string $right): bool {
        $model = Policy::NAME_MODEL;
        $z = $model['bias'];
        foreach (self::features($left, $candidate, $right) as $x) $z += $model['weights'][$x] ?? 0;
        return 1 / (1 + exp(-$z)) >= $model['cutoff'];
    }

    /** $tag(type, value) returns the token. Context windows count characters, as in the browser. */
    public static function replace(string $text, callable $tag): string {
        $out = preg_replace_callback(self::CANDIDATE, static function ($m) use ($text, $tag) {
            [$phrase, $start] = $m[0];
            $tokens = preg_split('/[ \t]+/', $phrase);
            $k = 0;
            while ($k < count($tokens) && preg_match(self::SKIP, $tokens[$k])) $k++;
            $n = count($tokens) - $k;
            if ($n < 2 || $n > 4) return $phrase;
            $offset = strlen(implode('', array_slice(preg_split('/([ \t]+)/', $phrase, -1, PREG_SPLIT_DELIM_CAPTURE), 0, 2 * $k)));
            $value = substr($phrase, $offset);
            $at = $start + $offset;
            $left = preg_replace('/^[\x80-\xBF]+/', '', substr($text, max(0, $at - 260), min(260, $at)));
            $left = mb_substr($left, -65, null, 'UTF-8');
            $right = mb_substr(substr($text, $start + strlen($phrase), 248), 0, 62, 'UTF-8');
            $left = (string) array_slice(preg_split('/[.!?;\n]/', $left), -1)[0];
            $right = (string) preg_split('/[.!?;\n]/', $right)[0];
            if (!self::person($left, $value, $right)) return $phrase;
            return substr($phrase, 0, $offset) . $tag('NAMA', $value);
        }, $text, -1, $count, PREG_OFFSET_CAPTURE);
        if ($out === null) throw new \RuntimeException('names');
        return $out;
    }
}
