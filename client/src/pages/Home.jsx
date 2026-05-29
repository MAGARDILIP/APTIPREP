import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { motion } from "framer-motion";
import {
  Sparkle,
  ShieldCheck,
  BarChart3,
  BrainCircuit,
  TrendingUp,
  Trophy,
  ArrowRight,
  Globe,
  MessageSquare,
  Share2,
  Mail,
} from "lucide-react";

const features = [
  {
    icon: <Sparkle className="w-8 h-8 text-violet-500" />,
    title: "Smart Test Creation",
    description:
      "Build tests in minutes with AI question generation, bulk import, and a powerful wizard.",
  },
  {
    icon: <ShieldCheck className="w-8 h-8 text-blue-500" />,
    title: "Secure Proctoring",
    description:
      "Fullscreen enforcement, camera monitoring, tab detection, and anti-cheat keyboard blocking.",
  },
  {
    icon: <BarChart3 className="w-8 h-8 text-amber-500" />,
    title: "Live Leaderboards",
    description:
      "Real-time ranked leaderboards during exams powered by Redis and Socket.io.",
  },
];

const stats = [
  { label: "Active Students", value: "10,000+" },
  { label: "Tests Conducted", value: "5,000+" },
  { label: "Questions Bank", value: "50,000+" },
  { label: "Colleges", value: "200+" },
];

export default function Home() {
  const { isAuthenticated } = useSelector((state) => state.auth);

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Background decorations */}
        <div className="absolute inset-0 bg-hero-pattern" />
        <div className="absolute top-20 left-10 w-72 h-72 bg-violet-500/10 rounded-full blur-3xl animate-float" />
        <div
          className="absolute bottom-20 right-10 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-float"
          style={{ animationDelay: "1.5s" }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-32">
          <div className="text-center max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <span className="badge-official text-sm mb-6 inline-flex items-center gap-1.5">
                <Sparkle className="w-4 h-4" />
                The Ultimate Aptitude Prep Platform
              </span>

              <h1 className="text-4xl sm:text-5xl lg:text-7xl font-extrabold leading-tight mb-6 tracking-tight">
                <span className="text-[rgb(var(--text-primary))]">
                  Master Your{" "}
                </span>
                <span className="gradient-text drop-shadow-sm">Aptitude</span>
                <br />
                <span className="text-[rgb(var(--text-primary))]">
                  Ace Every{" "}
                </span>
                <span className="gradient-text drop-shadow-sm">Test</span>
              </h1>

              <p className="text-lg sm:text-xl text-[rgb(var(--text-secondary))] max-w-2xl mx-auto mb-10 leading-relaxed font-light">
                Create, share and practice aptitude tests with AI-powered
                question generation, real-time proctoring, and live
                leaderboards. Built for excellence.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                {isAuthenticated ? (
                  <Link
                    to="/dashboard"
                    className="btn-primary text-lg px-8 py-3.5 flex items-center gap-2 shadow-glow hover:-translate-y-0.5 transition-all"
                  >
                    Go to Dashboard
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/register"
                      className="btn-primary text-lg px-8 py-3.5 flex items-center gap-2 shadow-glow hover:-translate-y-0.5 transition-all"
                    >
                      Get Started Free
                      <ArrowRight className="w-5 h-5" />
                    </Link>
                    <Link
                      to="/login"
                      className="btn-secondary text-lg px-8 py-3.5 hover:-translate-y-0.5 transition-all"
                    >
                      Login
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Stats Strip */}
      <section
        className="border-y"
        style={{
          borderColor: "rgb(var(--border-primary))",
          backgroundColor: "rgb(var(--bg-secondary))",
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                viewport={{ once: true }}
                className="text-center"
              >
                <p className="text-3xl sm:text-4xl font-extrabold gradient-text">
                  {stat.value}
                </p>
                <p className="text-sm font-medium text-[rgb(var(--text-tertiary))] mt-2 uppercase tracking-wide">
                  {stat.label}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold text-[rgb(var(--text-primary))] mb-4 tracking-tight">
            Everything You Need
          </h2>
          <p className="text-lg text-[rgb(var(--text-secondary))] max-w-xl mx-auto font-light">
            A complete platform for aptitude preparation with professional-grade
            tools for both creators and students.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {features.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              viewport={{ once: true }}
              className="card p-8 group border border-transparent hover:border-violet-500/20"
              style={{ backgroundColor: "rgb(var(--bg-card))" }}
            >
              <div className="mb-6 p-4 rounded-2xl w-fit bg-[rgb(var(--bg-secondary))] group-hover:scale-110 transition-transform duration-300">
                {feature.icon}
              </div>
              <h3 className="text-xl font-semibold text-[rgb(var(--text-primary))] mb-3 group-hover:text-violet-500 transition-colors">
                {feature.title}
              </h3>
              <p className="text-[rgb(var(--text-secondary))] leading-relaxed text-sm">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 gradient-primary opacity-95" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImciIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTTAgMGg2MHY2MEgweiIgZmlsbD0ibm9uZSIvPjxwYXRoIGQ9Ik0zMCAwdjYwTTAgMzBoNjAiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjA1KSIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0idXJsKCNnKSIvPjwvc3ZnPg==')] opacity-20" />

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
          <h2 className="text-3xl sm:text-5xl font-bold text-white mb-6 tracking-tight">
            Ready to Boost Your Preparation?
          </h2>
          <p className="text-lg text-white/90 mb-10 max-w-2xl mx-auto font-light">
            Join thousands of professionals and students already using AptiPrep
            to create, practice, and ace aptitude tests.
          </p>
          {!isAuthenticated && (
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-8 py-4 bg-white text-violet-700 rounded-xl font-bold text-lg hover:bg-white/90 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1"
            >
              Start Free — No Credit Card
              <ArrowRight className="w-5 h-5" />
            </Link>
          )}
        </div>
      </section>

      {/* Professional Footer */}
      <footer
        className="border-t pt-16 pb-8"
        style={{
          borderColor: "rgb(var(--border-primary))",
          backgroundColor: "rgb(var(--bg-secondary))",
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 lg:gap-12 mb-16">
            <div className="col-span-2 lg:col-span-2">
              <div className="flex items-center gap-2 mb-6">
                <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-md">
                  <span className="text-white font-bold text-xl">A</span>
                </div>
                <span className="font-bold text-xl tracking-tight text-[rgb(var(--text-primary))]">
                  AptiPrep
                </span>
              </div>
              <p className="text-sm text-[rgb(var(--text-secondary))] leading-relaxed mb-6 max-w-xs">
                The enterprise-grade platform for aptitude preparation.
                Empowering students and institutions with AI-driven testing
                tools.
              </p>
              <div className="flex items-center gap-4">
                <a
                  href="#"
                  className="p-2 rounded-full bg-[rgb(var(--bg-tertiary))] text-[rgb(var(--text-secondary))] hover:text-violet-500 hover:bg-violet-50 transition-colors"
                >
                  <MessageSquare className="w-5 h-5" />
                </a>
                <a
                  href="#"
                  className="p-2 rounded-full bg-[rgb(var(--bg-tertiary))] text-[rgb(var(--text-secondary))] hover:text-violet-500 hover:bg-violet-50 transition-colors"
                >
                  <Globe className="w-5 h-5" />
                </a>
                <a
                  href="#"
                  className="p-2 rounded-full bg-[rgb(var(--bg-tertiary))] text-[rgb(var(--text-secondary))] hover:text-violet-500 hover:bg-violet-50 transition-colors"
                >
                  <Share2 className="w-5 h-5" />
                </a>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-[rgb(var(--text-primary))] mb-4">
                Product
              </h4>
              <ul className="space-y-3 text-sm text-[rgb(var(--text-secondary))]">
                <li>
                  <a
                    href="#"
                    className="hover:text-violet-500 transition-colors"
                  >
                    Features
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-violet-500 transition-colors"
                  >
                    Pricing
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-violet-500 transition-colors"
                  >
                    Security
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-violet-500 transition-colors"
                  >
                    Enterprise
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-[rgb(var(--text-primary))] mb-4">
                Resources
              </h4>
              <ul className="space-y-3 text-sm text-[rgb(var(--text-secondary))]">
                <li>
                  <a
                    href="#"
                    className="hover:text-violet-500 transition-colors"
                  >
                    Question Bank
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-violet-500 transition-colors"
                  >
                    Mock Tests
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-violet-500 transition-colors"
                  >
                    Documentation
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-violet-500 transition-colors"
                  >
                    Blog
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-[rgb(var(--text-primary))] mb-4">
                Company
              </h4>
              <ul className="space-y-3 text-sm text-[rgb(var(--text-secondary))]">
                <li>
                  <a
                    href="#"
                    className="hover:text-violet-500 transition-colors"
                  >
                    About Us
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-violet-500 transition-colors"
                  >
                    Careers
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-violet-500 transition-colors"
                  >
                    Contact
                  </a>
                </li>
                <li>
                  <a
                    href="#"
                    className="hover:text-violet-500 transition-colors"
                  >
                    Partners
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div
            className="pt-8 border-t flex flex-col md:flex-row items-center justify-between gap-4"
            style={{ borderColor: "rgb(var(--border-primary))" }}
          >
            <p className="text-sm text-[rgb(var(--text-tertiary))]">
              © {new Date().getFullYear()} AptiPrep Inc. All rights reserved.
            </p>
            <div className="flex gap-6 text-sm text-[rgb(var(--text-tertiary))]">
              <a
                href="#"
                className="hover:text-[rgb(var(--text-primary))] transition-colors"
              >
                Privacy Policy
              </a>
              <a
                href="#"
                className="hover:text-[rgb(var(--text-primary))] transition-colors"
              >
                Terms of Service
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
