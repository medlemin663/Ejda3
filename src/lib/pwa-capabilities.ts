export type InstallAvailability = "installed" | "prompt" | "manual" | "unsupported";

export function isAppleMobileDevice(userAgent: string): boolean {
  return (
    /iPad|iPhone|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && /Mobile/i.test(userAgent))
  );
}

export function getInstallAvailability(input: {
  standalone: boolean;
  canPrompt: boolean;
  isAppleMobile: boolean;
}): InstallAvailability {
  if (input.standalone) return "installed";
  if (input.canPrompt) return "prompt";
  if (input.isAppleMobile) return "manual";
  return "unsupported";
}
