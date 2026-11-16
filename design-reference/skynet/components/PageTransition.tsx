"use client";

import { motion } from "framer-motion";
import { usePathname } from "next/navigation";
import { NVY_EASE } from "@/components/ui";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <motion.div
      key={pathname}
      // The page must remain usable even if client hydration or motion is
      // interrupted. Starting at zero made the entire route appear blank.
      initial={{ opacity: 1, y: 7 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: NVY_EASE }}
    >
      {children}
    </motion.div>
  );
}
