<?php
namespace RedaksiID;
defined('ABSPATH') || exit;

// Open warnings show as a count on the plugin's own menu item, not as notices on other screens (directory guideline 11).
add_action('admin_menu',static function () {
    $count = 0;
    if (current_user_can('manage_options')) $count = (Plugin::blocked_recent() ? 1 : 0) + count(Plugin::unlisted_hosts(Plugin::settings()));
    $title = 'Redaksi-ID' . ($count ? sprintf(' <span class="awaiting-mod count-%1$d"><span class="pending-count">%2$s</span></span>', $count, esc_html(number_format_i18n($count))) : '');
    add_options_page('Redaksi-ID',$title,'manage_options','redaksi-id',__NAMESPACE__ . '\dashboard');
});

add_action('admin_post_redaksi_id_save', static function () {
    if (!current_user_can('manage_options')) wp_die(esc_html__('Access denied.', 'redaksi-id'));
    check_admin_referer('redaksi_id_save');
    foreach (['mode','notice','hosts'] as $key) {
        if (isset($_POST[$key]) && !is_string($_POST[$key])) wp_die(esc_html__('Access denied.', 'redaksi-id'));
    }
    $old = Plugin::settings();
    $mode = isset($_POST['mode']) ? sanitize_key(wp_unslash($_POST['mode'])) : '';
    $notice = sanitize_textarea_field(wp_unslash($_POST['notice'] ?? ''));
    $raw = sanitize_textarea_field(wp_unslash($_POST['hosts'] ?? ''));
    $hosts = [];
    foreach (preg_split('/\s+/', strtolower(trim($raw)), -1, PREG_SPLIT_NO_EMPTY) as $host) {
        if (!filter_var($host,FILTER_VALIDATE_DOMAIN,FILTER_FLAG_HOSTNAME) || !preg_match('/\.[a-z]{2,63}$/D',$host)) {
            wp_die(esc_html__('Use one hostname per line without a protocol, port or path.', 'redaksi-id'));
        }
        if (!in_array($host, Plugin::HOSTS, true)) $hosts[] = $host;
    }
    $hosts = array_values(array_unique($hosts));
    if (!in_array($mode,['redaksi','monitor'],true) || !$notice) wp_die(esc_html__('Select a mode and enter a notice.', 'redaksi-id'));
    $confirm_monitor=$mode==='monitor';
    $restore_contact=$mode==='redaksi' && isset($_POST['restore_contact']) && sanitize_key(wp_unslash($_POST['restore_contact']))==='1';
    $names=isset($_POST['names']) && sanitize_key(wp_unslash($_POST['names']))==='1';
    $changed = update_option('redaksi_id_settings',compact('mode','hosts','notice','restore_contact','confirm_monitor','names'));
    $seen = (array) get_option('redaksi_id_unlisted', []);
    if (array_intersect_key($seen, array_flip($hosts))) update_option('redaksi_id_unlisted', array_diff_key($seen, array_flip($hosts)), false);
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
    // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only pagination of the log table.
    $page = max(1,absint(wp_unslash($_GET['logpage'] ?? 1)));
    // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- reads the plugin's own log table.
    $rows = $wpdb->get_results($wpdb->prepare("SELECT * FROM %i ORDER BY id DESC LIMIT 21 OFFSET %d",$wpdb->prefix.'redaksi_id_log',($page-1)*20));
    $reasons = ['stream'=>__('Streaming','redaksi-id'),'tools'=>__('Function calls','redaksi-id'),'secret'=>__('Access secret','redaksi-id'),'policy'=>__('Risky instruction','redaksi-id'),'active'=>__('Active content','redaksi-id'),'format'=>__('Unsupported format','redaksi-id'),'size'=>__('Too large','redaksi-id'),'error'=>__('Filter error','redaksi-id')];
    $blocked = Plugin::blocked_recent();
    $unlisted = Plugin::unlisted_hosts($settings);
    $events = ['input_guard'=>__('Message blocked','redaksi-id'),'output_guard'=>__('Response blocked','redaksi-id'),'contact_policy'=>__('Contact recovery changed','redaksi-id'),'name_policy'=>__('Name detection changed','redaksi-id'),'transport'=>__('Transport rejected','redaksi-id'),'request'=>__('Request','redaksi-id'),'mode'=>__('Mode change','redaksi-id'),'filter_error'=>__('Filter failed','redaksi-id'),'response_error'=>__('Restoration failed','redaksi-id')];
    ?>
    <div class="wrap">
    <h1>Redaksi-ID <small>0.3.0</small></h1>
    <?php if ($settings['mode']==='monitor'): ?>
    <div class="notice notice-warning inline"><p><?php esc_html_e('Monitor is active. Original messages are forwarded and AI responses are unrestricted. Use Redaction for public chats.', 'redaksi-id'); ?></p></div>
    <?php endif; ?>
    <?php if ($blocked): ?>
    <div class="notice notice-warning inline"><p><?php echo esc_html(sprintf(
        /* translators: %d: number of refused requests */
        _n('%d request in the last 24 hours was refused because of streaming or function calls. Visitors see a message that the chatbot is not set up. Turn off streaming and external functions in the chatbot plugin settings.', '%d requests in the last 24 hours were refused because of streaming or function calls. Visitors see a message that the chatbot is not set up. Turn off streaming and external functions in the chatbot plugin settings.', $blocked, 'redaksi-id'), $blocked)); ?></p></div>
    <?php endif; ?>
    <?php foreach ($unlisted as $host => $time): ?>
    <div class="notice notice-warning inline"><p><?php echo esc_html(sprintf(
        /* translators: 1: host name, 2: date and time */
        __('A request that looks like an AI API call went to %1$s, which is not registered, so it was not filtered (last seen %2$s). If the site uses this AI service, add it to Additional hosts.', 'redaksi-id'), $host, wp_date(get_option('date_format').' '.get_option('time_format'), (int) $time))); ?></p></div>
    <?php endforeach; ?>
    <?php // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- display flag set by our own redirect after a nonce-checked save.
    if (isset($_GET['saved'])): ?><div class="notice notice-success"><p><?php esc_html_e('Settings saved.','redaksi-id'); ?></p></div><?php endif; ?>
    <?php if (get_option('redaksi_id_log_failed')): ?><div class="notice notice-error"><p><?php esc_html_e('Some events could not be saved. Check the log table.','redaksi-id'); ?></p></div><?php endif; ?>
    <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
        <input type="hidden" name="action" value="redaksi_id_save">
        <?php wp_nonce_field('redaksi_id_save'); ?>
        <fieldset>
            <legend><h2><?php esc_html_e('Protection mode','redaksi-id'); ?></h2></legend>
            <p><label><input type="radio" name="mode" value="redaksi" <?php checked($settings['mode'],'redaksi'); ?>> <?php esc_html_e('Redaction replaces data with tokens. Requests stop if filtering fails.','redaksi-id'); ?></label></p>
            <p><label><input type="radio" name="mode" value="monitor" <?php checked($settings['mode'],'monitor'); ?>> <?php esc_html_e('Monitor records only types and counts. The original data still goes to the AI service.','redaksi-id'); ?></label></p>
        </fieldset>
        <p><?php esc_html_e('Redaction keeps tokens masked, rejects recognized high-risk instructions and restricts function calls and streaming. Monitor disables message and response protection.', 'redaksi-id'); ?></p>
        <details><summary><?php esc_html_e('Sensitive data coverage', 'redaksi-id'); ?></summary>
            <p><?php esc_html_e('Redaction recognizes 18 data types. Label names, addresses, dates of birth, family cards, passports, driver licenses, student IDs, bank and virtual accounts, health insurance, medical record numbers and diagnoses. Follow each Indonesian label with a colon and separate fields with a semicolon or line break.', 'redaksi-id'); ?></p>
            <p><?php esc_html_e('Without a label, Redaksi also recognizes account numbers after a bank name, street addresses with a house or block number, and names after a form of address or a self-introduction when name detection is on.', 'redaksi-id'); ?></p>
            <p><?php esc_html_e('Redaction holds messages and replies with recognized one-time codes, PINs, CVV codes, passwords, API keys or session tokens. Use synthetic data. Unlabelled values can be missed.', 'redaksi-id'); ?></p>
        </details>
        <p><label><input type="checkbox" name="names" value="1" <?php checked($settings['names']); ?>> <?php esc_html_e('Mask unlabelled names, for example after Bapak, Ibu, a.n. or a self-introduction.', 'redaksi-id'); ?></label></p>
        <p class="description"><?php esc_html_e('Turn this off if visitors often ask about public figures, because their names can be masked too. Name detection applies only to outgoing messages, not AI replies.', 'redaksi-id'); ?></p>
        <p><label><input type="checkbox" name="restore_contact" value="1" <?php checked($settings['restore_contact']); ?>> <?php esc_html_e('Allow recovery of a single email address or phone number from the last visitor message.', 'redaksi-id'); ?></label></p>
        <p class="description"><?php esc_html_e('Leave this off for maximum privacy. When enabled, only one email or phone token can be recovered as the entire final response. All other types stay masked.', 'redaksi-id'); ?></p>
        <h2><?php esc_html_e('Destination hosts','redaksi-id'); ?></h2>
        <p><?php echo esc_html(implode(', ',Plugin::HOSTS)); ?></p>
        <p><label for="rid-hosts"><?php esc_html_e('Additional hosts, one per line. Example api.example.com','redaksi-id'); ?></label></p>
        <textarea id="rid-hosts" class="large-text code" rows="3" name="hosts"><?php echo esc_textarea(implode("\n",$settings['hosts'])); ?></textarea>
        <h2><label for="rid-notice"><?php esc_html_e('Visitor notice','redaksi-id'); ?></label></h2>
        <p><?php esc_html_e('Place this shortcode near the AI message field.','redaksi-id'); ?> <code>[redaksi_id_notice]</code></p>
        <textarea id="rid-notice" class="large-text" rows="3" name="notice" required><?php echo esc_textarea($settings['notice']); ?></textarea>
        <?php submit_button(__('Save settings','redaksi-id')); ?>
    </form>
    <h2 id="log"><?php esc_html_e('Data flow log','redaksi-id'); ?></h2>
    <p><?php esc_html_e('Only requests through the WordPress HTTP API are logged. Token restoration requires a complete response without streaming.','redaksi-id'); ?>
    <?php echo esc_html(sprintf(
        /* translators: %d: number of days */
        __('Log rows older than %d days are deleted automatically every day.', 'redaksi-id'), Plugin::log_days())); ?></p>
    <div style="overflow-x:auto" tabindex="0" role="region" aria-labelledby="log">
    <table class="widefat striped"><thead><tr>
    <?php foreach ([__('Site time','redaksi-id'),__('Event','redaksi-id'),__('Host','redaksi-id'),__('Type and count','redaksi-id'),__('Reason','redaksi-id'),__('Mode','redaksi-id')] as $label): ?>
      <th scope="col"><?php echo esc_html($label); ?></th>
    <?php endforeach; ?></tr></thead><tbody>
    <?php if (!$rows): ?><tr><td colspan="6"><?php esc_html_e('No requests yet.','redaksi-id'); ?></td></tr><?php endif; ?>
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
    <p><?php foreach ([-1=>__('Newer','redaksi-id'),1=>__('Older','redaksi-id')] as $dir=>$label):
        if (($dir<0 && $page===1) || ($dir>0 && count($rows)<=20)) continue;
        ?><a class="button" href="<?php echo esc_url(add_query_arg('logpage',$page+$dir,admin_url('options-general.php?page=redaksi-id')).'#log'); ?>"><?php echo esc_html($label); ?></a> <?php endforeach; ?></p>
    </div>
    <?php
}
