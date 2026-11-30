export const homeFaqs = [
  {
    question: "Do you offer same-day delivery in Abuja?",
    answer:
      "Yes. Orders placed before 3pm qualify for same-day courier delivery across Maitama, Wuse, Asokoro, Garki, Jabi, Guzape, and neighbouring areas. Temperature-sensitive packs travel in insulated cooler bags.",
  },
  {
    question: "What happens during an IV drip session?",
    answer:
      "A registered nurse checks in with you before preparing your infusion. You settle into a private chair for 45 to 75 minutes while the drip runs at an unhurried pace.",
  },
  {
    question: "What is inside each vitamin pack?",
    answer:
      "Every pack lists its complete ingredients, benefits, and daily routine right on its product page. If you would like guidance choosing a formula, message our concierge before ordering.",
  },
  {
    question: "Can I walk into the studio without a booking?",
    answer:
      "Walk-ins are always welcome at our Theodak Plaza studio in CBD. If you prefer a private chair ready on arrival, reserve a time online or message us on WhatsApp.",
  },
  {
    question: "How do payments and booking fees work?",
    answer:
      "Online orders and reservations accept card, bank transfer, or USSD via Paystack. In the studio we accept bank transfer and POS, and online booking fees are credited toward your infusion.",
  },
  {
    question: "Can I speak with someone before buying or booking?",
    answer:
      "Of course. Reach out on WhatsApp, call the studio directly, or stop by in person and our team will help you select the right pack or infusion.",
  },
] as const;

export function faqJsonLd(faqs: readonly { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}
