<?php
namespace RedaksiID;
defined('ABSPATH') || exit;

add_action('admin_menu',static function () {
    add_options_page('Redaksi-ID','Redaksi-ID','manage_options','redaksi-id',__NAMESPACE__ . '\dashboard');
});

// A short pointer on other admin screens, so problems are seen without opening the settings page.
add_action('admin_notices', static function () {
    if (!current_user_can('manage_options') || ($_GET['page'] ?? '') === 'redaksi-id') return;
    if (!Plugin::blocked_recent() && !Plugin::unlisted_hosts(Plugin::settings())) return;
    printf('<div class="notice notice-warning"><p>%s <a href="%s">%s</a></p></div>',
        esc_html__('Redaksi-ID menolak permintaan karena streaming atau pemanggilan fungsi, atau menemukan host AI yang belum terdaftar.', 'redaksi-id'),
        esc_url(admin_url('options-general.php?page=redaksi-id')), esc_html__('Buka pengaturan', 'redaksi-id'));
});

add_action('admin_post_redaksi_id_save', static function () {
    if (!current_user_can('manage_options')) wp_die(esc_html__('Akses ditolak.', 'redaksi-id'));
    check_admin_referer('redaksi_id_save');
    foreach (['mode','notice','hosts'] as $key) {
        if (isset($_POST[$key]) && !is_string($_POST[$key])) wp_die(esc_html__('Akses ditolak.', 'redaksi-id'));
    }
    $old = Plugin::settings();
    $mode = isset($_POST['mode']) ? sanitize_key(wp_unslash($_POST['mode'])) : '';
    $notice = sanitize_textarea_field(wp_unslash($_POST['notice'] ?? ''));
    $raw = sanitize_textarea_field(wp_unslash($_POST['hosts'] ?? ''));
    $hosts = [];
    foreach (preg_split('/\s+/', strtolower(trim($raw)), -1, PREG_SPLIT_NO_EMPTY) as $host) {
        if (!filter_var($host,FILTER_VALIDATE_DOMAIN,FILTER_FLAG_HOSTNAME) || !preg_match('/\.[a-z]{2,63}$/D',$host)) {
            wp_die(esc_html__('Gunakan satu nama host per baris tanpa protokol, port, atau jalur.', 'redaksi-id'));
        }
        if (!in_array($host, Plugin::HOSTS, true)) $hosts[] = $host;
    }
    $hosts = array_values(array_unique($hosts));
    $seen = (array) get_option('redaksi_id_unlisted', []);
    if (array_intersect_key($seen, array_flip($hosts))) update_option('redaksi_id_unlisted', array_diff_key($seen, array_flip($hosts)), false);
    if (!in_array($mode,['redaksi','monitor'],true) || !$notice) wp_die(esc_html__('Pilih mode dan isi pemberitahuan.', 'redaksi-id'));
    $confirm_monitor=$mode==='monitor';
    $restore_contact=$mode==='redaksi' && ($_POST['restore_contact']??'')==='1';
    $names=($_POST['names']??'')==='1';
    $changed = update_option('redaksi_id_settings',compact('mode','hosts','notice','restore_contact','confirm_monitor','names'));
    if ($changed && $old['restore_contact']!==$restore_contact) Plugin::log('',$mode,'contact_policy');
    if ($changed && $old['names']!==$names) Plugin::log('',$mode,'name_policy');
    if ($changed && $old['mode'] !== $mode) Plugin::log('',$mode,'mode');
    wp_safe_redirect(add_query_arg('saved',1,admin_url('options-general.php?page=redaksi-id')));
    exit;
});

function dashboard(): void {
    global $wpdb;
    if (!current_user_can('manage_options')) return;
    $settings = Plugin::settings();
    $page = max(1,absint($_GET['logpage'] ?? 1));
    $rows = $wpdb->get_results($wpdb->prepare("SELECT * FROM %i ORDER BY id DESC LIMIT 21 OFFSET %d",$wpdb->prefix.'redaksi_id_log',($page-1)*20));
    $reasons = ['stream'=>__('Streaming','redaksi-id'),'tools'=>__('Pemanggilan fungsi','redaksi-id'),'secret'=>__('Rahasia akses','redaksi-id'),'policy'=>__('Instruksi berisiko','redaksi-id'),'active'=>__('Konten aktif','redaksi-id'),'format'=>__('Format tidak didukung','redaksi-id'),'size'=>__('Terlalu besar','redaksi-id'),'error'=>__('Galat filter','redaksi-id')];
    $blocked = Plugin::blocked_recent();
    $unlisted = Plugin::unlisted_hosts($settings);
    $events = ['input_guard'=>__('Pesan ditahan','redaksi-id'),'output_guard'=>__('Balasan ditahan','redaksi-id'),'contact_policy'=>__('Pemulihan kontak diubah','redaksi-id'),'name_policy'=>__('Deteksi nama diubah','redaksi-id'),'transport'=>__('Transport ditolak','redaksi-id'),'request'=>__('Permintaan','redaksi-id'),'mode'=>__('Perubahan mode','redaksi-id'),'filter_error'=>__('Filter gagal','redaksi-id'),'response_error'=>__('Pemulihan gagal','redaksi-id')];
    ?>
    <div class="wrap">
    <h1>Redaksi-ID <small>0.3.0</small></h1>
    <?php if ($settings['mode']==='monitor'): ?>
    <div class="notice notice-warning inline"><p><?php esc_html_e('Monitor aktif. Pesan asli diteruskan dan balasan AI tidak dibatasi. Gunakan Redaksi untuk percakapan publik.', 'redaksi-id'); ?></p></div>
    <?php endif; ?>
    <?php if ($blocked): ?>
    <div class="notice notice-warning inline"><p><?php echo esc_html(sprintf(
        /* translators: %d: number of refused requests */
        __('%d permintaan dalam 24 jam terakhir ditolak karena streaming atau pemanggilan fungsi. Pengunjung melihat pesan bahwa chatbot belum diatur. Matikan streaming dan fungsi eksternal di pengaturan plugin chatbot.', 'redaksi-id'), $blocked)); ?></p></div>
    <?php endif; ?>
    <?php foreach ($unlisted as $host => $time): ?>
    <div class="notice notice-warning inline"><p><?php echo esc_html(sprintf(
        /* translators: 1: host name, 2: date and time */
        __('Ada permintaan mirip API AI ke %1$s yang belum terdaftar, sehingga tidak disaring (terakhir %2$s). Jika itu layanan AI yang dipakai situs, tambahkan ke Host tambahan.', 'redaksi-id'), $host, wp_date(get_option('date_format').' '.get_option('time_format'), (int) $time))); ?></p></div>
    <?php endforeach; ?>
    <?php if (!empty($_GET['saved'])): ?><div class="notice notice-success"><p><?php esc_html_e('Pengaturan tersimpan.','redaksi-id'); ?></p></div><?php endif; ?>
    <?php if (get_option('redaksi_id_log_failed')): ?><div class="notice notice-error"><p><?php esc_html_e('Sebagian log gagal disimpan. Periksa tabel log.','redaksi-id'); ?></p></div><?php endif; ?>
    <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
        <input type="hidden" name="action" value="redaksi_id_save">
        <?php wp_nonce_field('redaksi_id_save'); ?>
        <fieldset>
            <legend><h2><?php esc_html_e('Mode perlindungan','redaksi-id'); ?></h2></legend>
            <p><label><input type="radio" name="mode" value="redaksi" <?php checked($settings['mode'],'redaksi'); ?>> <?php esc_html_e('Redaksi mengganti data dengan token. Jika penyaringan gagal, pengiriman dihentikan.','redaksi-id'); ?></label></p>
            <p><label><input type="radio" name="mode" value="monitor" <?php checked($settings['mode'],'monitor'); ?>> <?php esc_html_e('Monitor hanya mencatat jenis dan jumlah. Data asli tetap dikirim ke layanan AI.','redaksi-id'); ?></label></p>
        </fieldset>
        <p><?php esc_html_e('Redaksi mempertahankan token di balasan, menolak instruksi berisiko yang dikenali, dan membatasi panggilan fungsi serta streaming. Monitor menonaktifkan perlindungan pesan dan balasan.', 'redaksi-id'); ?></p>
        <details><summary><?php esc_html_e('Cakupan data sensitif', 'redaksi-id'); ?></summary>
            <p><?php esc_html_e('Redaksi mengenali 18 jenis data. Gunakan label seperti Nama, Alamat, Tanggal lahir, KK, Paspor, SIM, NISN, NIM, Rekening, VA, BPJS, Nomor RM dan Diagnosis diikuti tanda titik dua. Pisahkan setiap kolom dengan titik koma atau baris baru.', 'redaksi-id'); ?></p>
            <p><?php esc_html_e('Tanpa label, Redaksi juga mengenali nomor rekening setelah nama bank, alamat jalan yang memuat nomor rumah atau blok, dan nama setelah sapaan atau perkenalan diri bila deteksi nama aktif.', 'redaksi-id'); ?></p>
            <p><?php esc_html_e('Pesan dan balasan yang terdeteksi memuat OTP, PIN, CVV, kata sandi, kunci API atau token sesi ditahan di mode Redaksi. Hindari memasukkan data asli. Pola tanpa label bisa luput.', 'redaksi-id'); ?></p>
        </details>
        <p><label><input type="checkbox" name="names" value="1" <?php checked($settings['names']); ?>> <?php esc_html_e('Samarkan nama tanpa label, misalnya setelah Bapak, Ibu, a.n. atau perkenalan diri.', 'redaksi-id'); ?></label></p>
        <p class="description"><?php esc_html_e('Matikan jika pengunjung sering bertanya tentang tokoh publik, karena nama mereka juga bisa disamarkan. Deteksi nama hanya berlaku pada pesan keluar, bukan balasan AI.', 'redaksi-id'); ?></p>
        <p><label><input type="checkbox" name="restore_contact" value="1" <?php checked($settings['restore_contact']); ?>> <?php esc_html_e('Izinkan pemulihan satu email atau nomor HP dari pesan terakhir pengunjung.', 'redaksi-id'); ?></label></p>
        <p class="description"><?php esc_html_e('Biarkan opsi ini mati untuk privasi maksimum. Jika diaktifkan, hanya satu token email atau nomor HP yang dapat dipulihkan sebagai seluruh jawaban akhir. Semua jenis lain tetap disamarkan.', 'redaksi-id'); ?></p>
        <h2><?php esc_html_e('Host tujuan','redaksi-id'); ?></h2>
        <p><?php echo esc_html(implode(', ',Plugin::HOSTS)); ?></p>
        <p><label for="rid-hosts"><?php esc_html_e('Host tambahan, satu per baris. Contoh api.example.com','redaksi-id'); ?></label></p>
        <textarea id="rid-hosts" class="large-text code" rows="3" name="hosts"><?php echo esc_textarea(implode("\n",$settings['hosts'])); ?></textarea>
        <h2><label for="rid-notice"><?php esc_html_e('Pemberitahuan pengunjung','redaksi-id'); ?></label></h2>
        <p><?php esc_html_e('Letakkan kode singkat ini di dekat kolom pesan AI.','redaksi-id'); ?> <code>[redaksi_id_notice]</code></p>
        <textarea id="rid-notice" class="large-text" rows="3" name="notice" required><?php echo esc_textarea($settings['notice']); ?></textarea>
        <?php submit_button(__('Simpan pengaturan','redaksi-id')); ?>
    </form>
    <h2 id="log"><?php esc_html_e('Log aliran data','redaksi-id'); ?></h2>
    <p><?php esc_html_e('Hanya permintaan melalui WordPress HTTP API yang tercatat. Pemulihan token memerlukan jawaban utuh tanpa streaming.','redaksi-id'); ?>
    <?php echo esc_html(sprintf(
        /* translators: %d: number of days */
        __('Baris log yang lebih tua dari %d hari dihapus otomatis setiap hari.', 'redaksi-id'), Plugin::log_days())); ?></p>
    <div style="overflow-x:auto" tabindex="0" role="region" aria-labelledby="log">
    <table class="widefat striped"><thead><tr>
    <?php foreach ([__('Waktu situs','redaksi-id'),__('Peristiwa','redaksi-id'),__('Host','redaksi-id'),__('Jenis dan jumlah','redaksi-id'),__('Alasan','redaksi-id'),__('Mode','redaksi-id')] as $label): ?>
      <th scope="col"><?php echo esc_html($label); ?></th>
    <?php endforeach; ?></tr></thead><tbody>
    <?php if (!$rows): ?><tr><td colspan="6"><?php esc_html_e('Belum ada permintaan.','redaksi-id'); ?></td></tr><?php endif; ?>
    <?php foreach (array_slice($rows,0,20) as $row):
        $data = [];
        foreach ((array)json_decode($row->counts,true) as $k=>$n) $data[] = $k . ' × ' . (int)$n;
    ?><tr>
        <td><?php echo esc_html(get_date_from_gmt($row->waktu)); ?></td>
        <td><?php echo esc_html($events[$row->event] ?? '—'); ?></td>
        <td><?php echo esc_html($row->host ?: '—'); ?></td>
        <td><?php echo esc_html(implode(', ',$data) ?: '—'); ?></td>
        <td><?php echo esc_html($reasons[$row->reason ?? ''] ?? '—'); ?></td>
        <td><?php echo esc_html(ucfirst($row->mode)); ?></td>
    </tr><?php endforeach; ?>
    </tbody></table></div>
    <p><?php foreach ([-1=>__('Lebih baru','redaksi-id'),1=>__('Lebih lama','redaksi-id')] as $dir=>$label):
        if (($dir<0 && $page===1) || ($dir>0 && count($rows)<=20)) continue;
        ?><a class="button" href="<?php echo esc_url(add_query_arg('logpage',$page+$dir,admin_url('options-general.php?page=redaksi-id')).'#log'); ?>"><?php echo esc_html($label); ?></a> <?php endforeach; ?></p>
    </div>
    <?php
}
