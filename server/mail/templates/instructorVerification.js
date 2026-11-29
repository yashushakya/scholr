// Emails sent to an instructor when an admin reviews their identity document.

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

const layout = (title, bodyHtml) => `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    body { background-color: #ffffff; font-family: Arial, sans-serif; font-size: 16px; line-height: 1.4; color: #333333; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; text-align: center; }
    .logo { max-width: 200px; margin-bottom: 20px; }
    .message { font-size: 18px; font-weight: bold; margin-bottom: 20px; }
    .body { font-size: 16px; margin-bottom: 20px; }
    .reason { background: #f5f5f5; border-radius: 4px; padding: 12px; text-align: left; white-space: pre-wrap; }
    .support { font-size: 14px; color: #999999; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <a href="https://schlor.vercel.app"><img class="logo" src="https://i.ibb.co/g48x1XG/Untitled-design.png" alt="Scholr Logo"></a>
    <div class="message">${title}</div>
    <div class="body">${bodyHtml}</div>
    <div class="support">If you have any questions, reach out to us at <a href="mailto:info@Scholr.com">info@Scholr.com</a>.</div>
  </div>
</body>
</html>`

exports.instructorApproved = (name) =>
  layout(
    "Your instructor account is approved",
    `<p>Hey ${escapeHtml(name)},</p>
     <p>Your identity has been verified. You can now create courses and upload content on Scholr.</p>`
  )

exports.instructorRejected = (name, reason) =>
  layout(
    "Your identity verification was not approved",
    `<p>Hey ${escapeHtml(name)},</p>
     <p>We could not verify your identity document for this reason:</p>
     <p class="reason">${escapeHtml(reason)}</p>
     <p>Log in to your dashboard to upload a new document.</p>`
  )
