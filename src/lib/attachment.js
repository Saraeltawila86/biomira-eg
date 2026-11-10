import { api } from "@/api/client";

/**
 * Opens a result attachment. Public URLs (https://...) open directly;
 * private file URIs are converted to a short-lived signed URL first.
 */
export async function openAttachment(attachmentUrl) {
  if (!attachmentUrl) return;
  if (/^https?:\/\//.test(attachmentUrl)) {
    window.open(attachmentUrl, "_blank");
    return;
  }
  // Open the tab synchronously (inside the click) so pop-up blockers allow it,
  // then point it at the signed URL once it's ready.
  const win = window.open("", "_blank");
  try {
    const { signed_url } = await api.integrations.Core.CreateFileSignedUrl({ file_uri: attachmentUrl });
    if (win) win.location.href = signed_url;
    else window.location.href = signed_url;
  } catch (err) {
    if (win) win.close();
    console.error("Failed to open attachment", err);
  }
}