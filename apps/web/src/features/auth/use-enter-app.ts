import { useRouter } from "next/navigation";
import { useState } from "react";
import { HOME } from "@/shared/lib/routes";

/** After a successful login/signup/activation/reset: open the app, staying busy until it does. */
export function useEnterApp() {
  const router = useRouter();
  const [entering, setEntering] = useState(false);

  function enterApp() {
    setEntering(true);
    router.replace(HOME);
  }

  return { entering, enterApp };
}
