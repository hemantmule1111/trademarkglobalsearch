<?php
/**
 * TMSG site configuration.
 *
 * Copy this file to config.php and edit the values. config.php is never
 * overwritten by a redeploy, so your settings and admin password survive updates.
 */
return [
    // Public URL of the site without trailing slash, e.g. https://www.trademarkglobalsearch.com
    // Leave empty to detect automatically (works at a domain root or in a subfolder).
    'site_url' => '',

    // Admin login. Leave password_hash empty: the first visit to /admin will ask
    // you to create a password and will store its hash in data/admin.php.
    'admin_user' => 'admin',

    // Where new inquiries are emailed. Leave empty to only store them in the admin panel.
    'notify_email' => 'support@trademarkglobalsearch.com',

    // "From" address for notification emails (should be a mailbox on your domain).
    'mail_from' => 'no-reply@trademarkglobalsearch.com',

    // Max upload size for admin images, in bytes.
    'max_upload' => 5 * 1024 * 1024,
];
