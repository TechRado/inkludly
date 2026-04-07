import { ReactNode } from "react";
import { motion } from "framer-motion";

interface AnimatedListProps {
  children: ReactNode[];
  className?: string;
  staggerDelay?: number;
}

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.06,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: "easeOut" as const },
  },
};

export const AnimatedList = ({ children, className, staggerDelay }: AnimatedListProps) => (
  <motion.div
    variants={{
      ...containerVariants,
      visible: { transition: { staggerChildren: staggerDelay ?? 0.06 } },
    }}
    initial="hidden"
    animate="visible"
    className={className}
  >
    {children}
  </motion.div>
);

export const AnimatedListItem = ({ children, className }: { children: ReactNode; className?: string }) => (
  <motion.div variants={itemVariants} className={className}>
    {children}
  </motion.div>
);

export default AnimatedList;
