import { Smartphone } from "lucide-react";

export const APK_PATH = "/downloads/bank-demo.apk";

/** Link to the Android app. Hidden inside the installed app itself. */
export function AndroidDownload() {
  if (window.matchMedia("(display-mode: standalone)").matches) return null;
  return (
    <p className="apk-download">
      <a href={APK_PATH} download="bank-demo.apk"><Smartphone size={18} aria-hidden="true" /> <span>Download Android app (APK)</span></a>
    </p>
  );
}
