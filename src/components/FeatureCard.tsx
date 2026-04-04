import { motion } from "framer-motion";
import { LucideIcon } from "lucide-react";

interface FeatureCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  index?: number;
  accentColor?: string;
}

const FeatureCard = ({ icon: Icon, title, description, index = 0, accentColor }: FeatureCardProps) => (
  <motion.div
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "-60px" }}
    transition={{ duration: 0.5, delay: index * 0.1 }}
    className="bg-card rounded-xl p-6 card-elevated border border-border overflow-hidden relative"
    style={accentColor ? { borderTopWidth: "3px", borderTopColor: accentColor } : undefined}
  >
    <div
      className="w-11 h-11 rounded-lg flex items-center justify-center mb-4"
      style={accentColor ? { backgroundColor: `${accentColor}18` } : undefined}
    >
      <Icon className="w-5 h-5" style={accentColor ? { color: accentColor } : undefined} />
    </div>
    <h3 className="font-heading font-semibold text-foreground text-lg mb-2">{title}</h3>
    <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
  </motion.div>
);

export default FeatureCard;
