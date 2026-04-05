import { motion } from "framer-motion";
import { LucideIcon } from "lucide-react";

interface FeatureCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  index?: number;
  accentColor?: string;
  gradient?: { bg: string; text: string };
}

const FeatureCard = ({ icon: Icon, title, description, index = 0, accentColor, gradient }: FeatureCardProps) => (
  <motion.div
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "-60px" }}
    transition={{ duration: 0.5, delay: index * 0.1 }}
    className="bg-card rounded-3xl p-6 card-elevated border border-border overflow-hidden relative group hover:-translate-y-1 transition-all duration-300"
    style={!gradient && accentColor ? { borderTopWidth: "3px", borderTopColor: accentColor } : undefined}
  >
    <div
      className={`w-[72px] h-[72px] rounded-full flex items-center justify-center mb-5 shadow-sm transition-transform duration-300 group-hover:scale-110 ${
        gradient ? `bg-gradient-to-br ${gradient.bg}` : ""
      }`}
      style={!gradient && accentColor ? { backgroundColor: `${accentColor}18` } : undefined}
    >
      <Icon
        className={`w-8 h-8 ${gradient ? gradient.text : ""}`}
        style={!gradient && accentColor ? { color: accentColor } : undefined}
      />
    </div>
    <h3 className="font-heading font-semibold text-foreground text-lg mb-2">{title}</h3>
    <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
  </motion.div>
);

export default FeatureCard;
