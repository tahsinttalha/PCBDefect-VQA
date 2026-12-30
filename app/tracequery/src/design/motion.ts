export const EMPHASISED_DECEL = [0.2, 0.0, 0.0, 1.0] as const;

export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 380,
  damping: 32,
  mass: 0.9,
};

export const SPRING_GENTLE = {
  type: "spring" as const,
  stiffness: 300,
  damping: 30,
  mass: 0.95,
};

export const QUICK_SETTLE = {
  duration: 0.18,
  ease: EMPHASISED_DECEL,
};

export const ENTER_TRANSITION = {
  duration: 0.28,
  ease: EMPHASISED_DECEL,
};
