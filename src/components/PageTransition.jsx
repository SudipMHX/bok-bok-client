import { motion, useReducedMotion } from "framer-motion";

const MotionDiv = motion.div;

const pageVariants = {
  initial: {
    opacity: 0,
    y: 10,
  },
  in: {
    opacity: 1,
    y: 0,
  },
  out: {
    opacity: 0,
    y: -8,
  },
};

const PageTransition = ({ children }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <MotionDiv
      initial={shouldReduceMotion ? false : "initial"}
      animate="in"
      exit={shouldReduceMotion ? undefined : "out"}
      variants={pageVariants}
      transition={
        shouldReduceMotion
          ? { duration: 0 }
          : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
      }
      className="w-full"
    >
      {children}
    </MotionDiv>
  );
};

export default PageTransition;
