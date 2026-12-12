<?php
defined('WP_UNINSTALL_PLUGIN') || exit;
global $wpdb;
$wpdb->query($wpdb->prepare('DROP TABLE IF EXISTS %i',$wpdb->prefix.'redaksi_id_log'));
delete_option('redaksi_id_settings');
delete_option('redaksi_id_log_failed');
