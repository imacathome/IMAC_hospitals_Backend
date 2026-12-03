import Service from "../models/service.js";
import Area from "../models/area.js";
import Page from "../models/page.js";
import Testimonial from "../models/testimonial.js";
import MediaAsset from "../models/mediaAsset.js";
import EmailTemplate from "../models/emailTemplate.js";
import AutomationConfig from "../models/automationConfig.js";
import SiteSettings from "../models/siteSettings.js";
import BlogPost from "../models/blogPost.js";
import Lead, { LEAD_SOURCES, LEAD_STATUSES } from "../models/lead.js";
import ActivityLog from "../models/activityLog.js";

/**
 * Populate initial IMAC At Home & IMAC-CMS data into MongoDB.
 */
export const seedDatabase = async ({ reset = false } = {}) => {
  if (reset) {
    await Promise.all([
      Service.deleteMany({}),
      Area.deleteMany({}),
      Page.deleteMany({}),
      Testimonial.deleteMany({}),
      MediaAsset.deleteMany({}),
      EmailTemplate.deleteMany({}),
      AutomationConfig.deleteMany({}),
      SiteSettings.deleteMany({}),
      BlogPost.deleteMany({}),
      Lead.deleteMany({}),
      ActivityLog.deleteMany({}),
    ]);
  }

  const now = Date.now();

  const seedServices = [
    {
      title: "Nursing care at home",
      shortTitle: "Nursing",
      slug: "nursing-care-at-home",
      route: "/nursing",
      status: "Published",
      featured: true,
      order: 1,
      priceLabel: "From ₹1,200 / 12-hr shift",
      subtitle: "Clinical care by trained nurses",
      blurb: "Wound care, IV, catheter and tracheostomy care by qualified nurses.",
      description:
        "BSc & GNM certified nurses trained in ICU step-down, surgical dressing, IV infusion, Ryle's tube feeding, and vitals monitoring at home.",
      eyebrow: "Nursing at home",
      heroH1: "Nurse at home in Mumbai — verified, trained & available 24×7",
      heroLead:
        "Qualified nurses for injections, IV therapy, wound dressing, catheter care and post-operative recovery — in the comfort of your home.",
      chips: ["Trained nurses", "12 h · 24 h · live-in", "Upfront pricing"],
      inclusions: [
        "Police & Aadhaar verified nursing staff",
        "Daily vitals chart shared with family on WhatsApp",
        "24-hour backup replacement guarantee",
        "Supervision by senior nursing officer",
      ],
      packages: [
        { name: "12-Hour Day / Night Shift", price: "₹1,200 / shift" },
        { name: "24-Hour Live-In Nurse", price: "₹2,100 / day" },
        { name: "14-Day Post-Op Nursing Plan", price: "₹16,000 / fortnight" },
      ],
      metaTitle: "Home Nursing Care in Mumbai & Thane | IMAC At Home",
      metaDesc:
        "Certified home nurses for IV therapy, wound dressing, tracheostomy & post-ICU care in Mumbai, Thane and Navi Mumbai.",
    },
    {
      title: "Elderly care",
      shortTitle: "Attendant",
      slug: "elderly-care",
      route: "/attendant",
      status: "Published",
      featured: true,
      order: 2,
      priceLabel: "From ₹900 / day",
      subtitle: "Daily living & companionship",
      blurb: "Help with bathing, mobility, medicines and company, day or night.",
      description:
        "Compassionate trained caregivers for seniors needing assistance with daily living, dementia support, fall prevention, and medication reminders.",
      eyebrow: "Attendant at home",
      heroH1: "Patient attendant at home — compassionate, verified caretakers",
      heroLead:
        "Day, night and 24-hour attendants for elderly, bedridden and recovering patients — with a free replacement if you are not satisfied.",
      chips: ["Background verified", "Male & female", "Upfront pricing"],
      inclusions: [
        "Personal hygiene, grooming & mobility assistance",
        "Dementia & Alzheimer's sensitive care routines",
        "Weekly coordinator check-in for NRI families",
      ],
      packages: [
        { name: "12-Hour Caregiver", price: "₹900 / shift" },
        { name: "24-Hour Attendant", price: "₹1,650 / day" },
        { name: "Monthly Elder Care Plan", price: "₹24,500 / month" },
      ],
      metaTitle: "Elderly Care & Senior Attendants at Home | IMAC At Home",
      metaDesc:
        "Verified caregivers and attendants for senior citizens in Mumbai, Thane and Navi Mumbai. Ideal for local & NRI families.",
    },
    {
      title: "Medical equipment rental",
      shortTitle: "Equipment",
      slug: "medical-equipment-rental",
      route: "/equipment",
      status: "Published",
      featured: true,
      order: 3,
      priceLabel: "From ₹150 / day",
      subtitle: "Beds, oxygen, wheelchairs",
      blurb: "Oxygen concentrators, hospital beds, wheelchairs, delivered.",
      description:
        "Sanitised ICU-grade medical devices delivered, installed, and demonstrated at your home within 4–6 hours.",
      eyebrow: "Equipment at home",
      heroH1: "Medical equipment on rent in Mumbai — delivered & set up at home",
      heroLead:
        "Hospital beds, oxygen concentrators, BiPAP/CPAP, wheelchairs and more — delivered, installed and supported by our team.",
      chips: ["Delivery & setup", "Refundable deposit", "Sanitised units"],
      inclusions: [
        "Hospital-grade sanitisation certificate",
        "Same-day delivery & setup across MMR",
        "24/7 technical swap guarantee",
      ],
      packages: [
        { name: "Wheelchair / Walker Rental", price: "₹150 / day" },
        { name: "5L Oxygen Concentrator", price: "₹3,500 / month" },
        { name: "Motorised 5-Function ICU Bed", price: "₹5,500 / month" },
      ],
      metaTitle: "Medical Equipment on Rent in Mumbai | IMAC At Home",
      metaDesc:
        "Rent oxygen concentrators, motorised hospital beds, BiPAP & wheelchairs in Mumbai with same-day doorstep delivery.",
    },
    {
      title: "Post-hospitalisation care",
      shortTitle: "ICU setup",
      slug: "post-hospitalisation-care",
      route: "/icu",
      status: "Published",
      featured: true,
      order: 4,
      priceLabel: "Packages from ₹14,000 / week",
      subtitle: "Doctor-led critical & step-down care",
      blurb: "Nurse, physio and equipment coordinated from discharge day.",
      description:
        "End-to-end hospital-to-home transition managed by one dedicated care coordinator from ambulance discharge to full recovery.",
      eyebrow: "ICU setup at home",
      heroH1: "ICU setup at home in Mumbai — doctor-led critical care, in a familiar place",
      heroLead:
        "Monitoring, oxygen or ventilator support and ICU-trained nurses, planned with your treating doctor for medically stable patients.",
      chips: ["Itemised quote", "ICU-trained nurses", "Escalation protocol"],
      inclusions: [
        "Discharge summary review before patient leaves hospital",
        "Room setup with hospital bed & consumables",
        "Bundled nurse + physiotherapist schedule",
      ],
      packages: [
        { name: "7-Day Recovery Bundle", price: "₹14,000 / week" },
        { name: "30-Day Surgical Step-Down", price: "₹48,000 / month" },
      ],
      metaTitle: "Post-Hospitalisation & Home ICU Packages | IMAC At Home",
      metaDesc:
        "Coordinated post-surgery and ICU step-down care packages in Mumbai, Thane and Navi Mumbai.",
    },
    {
      title: "Physiotherapy at home",
      shortTitle: "Physiotherapy",
      slug: "physiotherapy-at-home",
      status: "Published",
      featured: true,
      order: 5,
      priceLabel: "From ₹800 / session",
      blurb: "Rehab after knee or hip replacement, stroke and back pain.",
      description:
        "MPT & BPT physiotherapists visiting your home with portable electrotherapy and structured recovery milestones.",
      inclusions: [
        "Initial mobility & pain baseline assessment",
        "Orthopaedic, neuro & cardiopulmonary rehab",
        "Progress report after every 5 sessions",
      ],
      packages: [
        { name: "Single Assessment & Session", price: "₹800 / visit" },
        { name: "10-Session Ortho Rehab Pack", price: "₹7,200" },
        { name: "20-Session Stroke Neuro Pack", price: "₹13,500" },
      ],
      metaTitle: "Physiotherapy at Home in Mumbai & Thane | IMAC At Home",
      metaDesc:
        "Qualified home physiotherapists for knee replacement, stroke recovery, slip disc & elderly mobility across Mumbai.",
    },
    {
      title: "Doctor consultation at home",
      shortTitle: "Doctor visit",
      slug: "doctor-consultation-at-home",
      status: "Published",
      featured: true,
      order: 6,
      priceLabel: "From ₹1,500 / visit",
      blurb: "GP and specialist visits for patients who can't travel.",
      description:
        "Experienced MBBS & MD physicians conducting thorough home examinations, prescription reviews, and hospital coordination when needed.",
      inclusions: [
        "45-minute unhurried bedside consultation",
        "Digital prescription & lab test ordering",
        "Follow-up teleconsultation included for 7 days",
      ],
      packages: [
        { name: "General Physician Home Visit", price: "₹1,500 / visit" },
        { name: "Specialist Geriatric Visit", price: "₹2,400 / visit" },
      ],
      metaTitle: "Doctor Home Visit in Mumbai, Thane & Navi Mumbai | IMAC At Home",
      metaDesc:
        "Book verified MBBS & specialist doctors for home visits within hours for bedridden or elderly patients.",
    },
    {
      title: "Newborn care",
      shortTitle: "Newborn care",
      slug: "newborn-care",
      status: "Published",
      featured: true,
      order: 7,
      priceLabel: "From ₹1,100 / day",
      blurb: "Trained baby-care nurses for the first weeks at home.",
      description:
        "Gentle, experienced newborn & postnatal mother care specialists supporting feeding routines, baby massage, bathing, and night rest.",
      inclusions: [
        "Health & vaccination screened baby-care specialists",
        "Lactation & safe sleep hygiene support",
        "Flexible 12-hr night or 24-hr live-in plans",
      ],
      packages: [
        { name: "12-Hour Night Baby Nurse", price: "₹1,100 / night" },
        { name: "21-Day Newborn & Mother Plan", price: "₹32,000" },
      ],
      metaTitle: "Newborn Baby & Postnatal Care at Home | IMAC At Home",
      metaDesc:
        "Experienced newborn care nurses and japa support at home in Mumbai, Thane and Navi Mumbai.",
    },
  ];

  if ((await Service.countDocuments()) === 0) {
    await Service.insertMany(seedServices);
  }

  const seedAreas = [
    {
      name: "Mumbai",
      slug: "home-care-mumbai",
      publicSlug: "mumbai",
      status: "Published",
      order: 1,
      sla: "Within 4–12 hours",
      headline: "Home nursing & elder care across South Mumbai, Dadar, Bandra & Powai",
      lead: "Nursing care across Mumbai — Bandra to Borivali, Powai to Chembur.",
      neighborhoods: "Colaba, Worli, Dadar, Bandra, Khar, Santacruz, Powai, Mulund",
      localities: ["Bandra", "Powai", "Chembur", "Borivali", "Malad", "Goregaon", "Mulund", "Dadar"],
      hospitals: ["Lilavati Hospital", "Hinduja Hospital", "Wockhardt Hospitals"],
      imageKey: "mum0",
      metaTitle: "Home Healthcare & Nursing Services in Mumbai | IMAC At Home",
      metaDesc: "Police-verified home nurses, caregivers and physiotherapists across Mumbai within 24 hours.",
    },
    {
      name: "Thane",
      slug: "home-care-thane",
      publicSlug: "thane",
      status: "Published",
      order: 2,
      sla: "Within 4–12 hours",
      headline: "Dedicated care coordinators in Thane West, Ghodbunder & Hiranandani",
      lead: "Verified nurses for homes across Thane — from Ghodbunder Road to Naupada.",
      neighborhoods: "Ghodbunder Road, Hiranandani Estate, Vartak Nagar, Majiwada, Naupada",
      localities: ["Ghodbunder Road", "Hiranandani Estate", "Majiwada", "Naupada", "Vartak Nagar"],
      hospitals: ["Jupiter Hospital", "Bethany Hospital", "Currae Hospital"],
      imageKey: "mum2",
      metaTitle: "Home Nursing & Elderly Care in Thane | IMAC At Home",
      metaDesc: "Trusted home nurses, senior caregivers & medical equipment rental in Thane West & East.",
    },
    {
      name: "Andheri",
      slug: "home-care-andheri",
      publicSlug: "andheri",
      status: "Published",
      order: 3,
      sla: "Within 4 hours",
      headline: "Rapid nursing & physiotherapy dispatch across Andheri East & West",
      lead: "Home nursing across Andheri East & West, Lokhandwala and Versova.",
      neighborhoods: "Lokhandwala, Versova, Seven Bungalows, Chakala, Marol, Jogeshwari",
      localities: ["Andheri West", "Andheri East", "Lokhandwala", "Versova", "Seven Bungalows"],
      hospitals: ["Kokilaben Dhirubhai Ambani Hospital", "Nanavati Max", "Seven Hills Hospital"],
      imageKey: "mum1",
      metaTitle: "Home Nurse & Physiotherapy in Andheri Mumbai | IMAC At Home",
      metaDesc: "Fast doorstep nursing, post-surgery rehab and caregiver support in Andheri East & West.",
    },
    {
      name: "Navi Mumbai",
      slug: "home-care-navi-mumbai",
      publicSlug: "navi-mumbai",
      status: "Published",
      order: 4,
      sla: "Within 6–12 hours",
      headline: "Complete home healthcare across Vashi, Nerul, Seawoods & Kharghar",
      lead: "Home nursing in Vashi, Nerul, Kharghar and across Navi Mumbai.",
      neighborhoods: "Vashi, Sanpada, Nerul, Seawoods, Belapur, Kharghar, Airoli",
      localities: ["Vashi", "Nerul", "Sanpada", "Airoli", "Belapur CBD", "Seawoods"],
      hospitals: ["Apollo Hospital CBD", "MGM Vashi", "DY Patil Nerul", "Fortis Vashi"],
      imageKey: "mum2",
      metaTitle: "Home Care & Nursing Services in Navi Mumbai | IMAC At Home",
      metaDesc: "Verified nurses, physiotherapists & hospital beds delivered across Vashi, Nerul & Kharghar.",
    },
    {
      name: "Panvel",
      slug: "home-care-panvel",
      publicSlug: "panvel",
      status: "Published",
      order: 5,
      sla: "Within 12–24 hours",
      headline: "Reliable senior care & post-hospitalisation support in New Panvel",
      lead: "Home nursing in Panvel, Kamothe, Kalamboli and nearby.",
      neighborhoods: "New Panvel, Kamothe, Kalamboli, Ulwe, Palaspe",
      localities: ["Old Panvel", "New Panvel", "Kamothe", "Kalamboli", "Khanda Colony"],
      hospitals: ["MGM Kamothe", "ACTREC Kharghar", "Lifeline Hospital Panvel"],
      imageKey: "mum1",
      metaTitle: "Elderly Care & Home Nursing in Panvel | IMAC At Home",
      metaDesc: "Verified caregivers, home nurses & equipment rental for families in Panvel and Kamothe.",
    },
  ];

  if ((await Area.countDocuments()) === 0) {
    await Area.insertMany(seedAreas);
  }

  if ((await Page.countDocuments()) === 0) {
    await Page.insertMany([
      {
        title: "Home Page",
        slug: "/",
        status: "Published",
        metaTitle: "IMAC At Home | Home Nursing, Elder Care & Physiotherapy in Mumbai",
        metaDesc:
          "Police-verified home nurses, caregivers, physiotherapists and medical equipment across Mumbai, Thane & Navi Mumbai.",
        sections: [
          {
            id: "sec-hero",
            type: "hero",
            name: "Hero & Callback Form",
            visible: true,
            heading: "Home nursing, elder care and physiotherapy across Mumbai, Thane and Navi Mumbai",
            subheading:
              "Verified nurses, caregivers and physiotherapists at your door, usually within 24 hours. One coordinator manages the whole plan.",
            ctaText: "Get a call back",
            formTitle: "Request a call back",
            formSubtitle: "We call within 30 minutes, 8 am – 10 pm.",
            trustBadges: [
              "Police-verified staff",
              "Replacement within 24 h",
              "Prepaid packages, no hidden fees",
            ],
          },
          {
            id: "sec-services",
            type: "services",
            name: "Services Grid",
            visible: true,
            heading: "Services",
            subheading: "Seven services, one care coordinator.",
          },
          {
            id: "sec-areas",
            type: "areas",
            name: "Areas We Cover",
            visible: true,
            heading: "Areas we cover",
            subheading: "Local care teams stationed across Mumbai Metropolitan Region.",
          },
          {
            id: "sec-testimonials",
            type: "testimonials",
            name: "Family Stories & Reviews",
            visible: true,
            heading: "Trusted by Mumbai & NRI families",
            subheading: "Real feedback from families we support every day.",
          },
          {
            id: "sec-blog",
            type: "blog",
            name: "Latest Blog Articles",
            visible: true,
            heading: "From the blog",
            subheading: "Practical guides on home nursing, recovery and senior safety.",
          },
        ],
      },
      {
        title: "NRI Family Care",
        slug: "/nri-care",
        status: "Published",
        metaTitle: "NRI Parent Care in Mumbai & Thane | IMAC At Home",
        metaDesc:
          "Manage medical care, home nursing & weekly doctor updates for your parents in Mumbai from abroad.",
        sections: [
          {
            id: "sec-nri-hero",
            type: "richtext",
            name: "NRI Care Overview",
            visible: true,
            heading: "Caring for your parents in Mumbai, even from 8,000 miles away",
            subheading: "Dedicated WhatsApp reporting, video check-ins, and emergency hospital coordination.",
            body: "Over 30% of our families live in the US, UK, UAE, and Singapore. We send daily vitals logs, medicine adherence updates, and coordinate diagnostic tests at home so you never feel out of the loop.",
          },
        ],
      },
      {
        title: "About IMAC At Home",
        slug: "/about",
        status: "Published",
        metaTitle: "About IMAC At Home | Clinical Home Healthcare Team",
        metaDesc: "Learn about our clinical protocols, staff verification and 24-hour coordinator model.",
        sections: [
          {
            id: "sec-about-body",
            type: "richtext",
            name: "Mission & Verification Standard",
            visible: true,
            heading: "Hospital-grade protocols with the warmth of home",
            subheading: "Every nurse and caregiver completes a 4-stage clinical & background screening.",
            body: "Founded to bridge the gap between hospital discharge and comfortable recovery at home, IMAC At Home pairs qualified clinicians with a single dedicated coordinator per family.",
          },
        ],
      },
      {
        title: "Policies & Refund Terms",
        slug: "/policies",
        status: "Published",
        metaTitle: "Privacy, Terms & Refund Policy | IMAC At Home",
        metaDesc: "Transparent cancellation, replacement and refund terms for prepaid care packages.",
        sections: [
          {
            id: "sec-policy-body",
            type: "richtext",
            name: "Refund & Replacement Guarantee",
            visible: true,
            heading: "Prepaid packages with pro-rata refund guarantee",
            subheading: "No lock-in clauses or hidden agency fees.",
            body: "If care is paused early due to recovery or hospital readmission, unused days on prepaid packages are refunded pro-rata within 5 working days. Replacement staff are provided within 24 hours on request.",
          },
        ],
      },
    ]);
  }

  if ((await Testimonial.countDocuments()) === 0) {
    await Testimonial.insertMany([
      {
        name: "Meenakshi Joshi",
        area: "Thane",
        service: "Post-hospitalisation care",
        nri: true,
        rating: 5,
        status: "Published",
        quote:
          "I live in Singapore and my father needed 24-hour nursing after hip surgery. IMAC set up the hospital bed before discharge and sent daily WhatsApp vitals without me having to chase anyone.",
      },
      {
        name: "Dr. Arvind Kulkarni",
        area: "Andheri",
        service: "Physiotherapy at home",
        nri: false,
        rating: 5,
        status: "Published",
        quote:
          "Punctual physiotherapist who brought portable TENS equipment and got my mother walking with a frame within three weeks.",
      },
      {
        name: "Farhan Merchant",
        area: "Mumbai",
        service: "Elderly care",
        nri: false,
        rating: 5,
        status: "Published",
        quote:
          "When our caregiver had a family emergency, IMAC sent a trained replacement the very same evening. That reliability matters most.",
      },
    ]);
  }

  if ((await MediaAsset.countDocuments()) === 0) {
    await MediaAsset.insertMany([
      {
        title: "Home Nurse Vitals Check",
        filename: "home-nurse-vitals.svg",
        folder: "Services",
        alt: "Registered nurse checking blood pressure of senior patient at home",
        dimensions: "1200 × 800",
        size: "48 KB",
        accent: "#07A6BD",
        usedIn: ["Home Hero", "Nursing care at home"],
      },
      {
        title: "Physiotherapy Knee Rehab",
        filename: "physio-knee-rehab.svg",
        folder: "Services",
        alt: "Physiotherapist assisting elderly patient with knee extension exercises",
        dimensions: "1200 × 800",
        size: "52 KB",
        accent: "#1f9d6b",
        usedIn: ["Physiotherapy at home"],
      },
      {
        title: "Hospital Discharge Checklist Cover",
        filename: "discharge-checklist-cover.svg",
        folder: "Blog",
        alt: "Post-hospitalisation recovery room setup at home",
        dimensions: "1600 × 900",
        size: "64 KB",
        accent: "#2F4164",
        usedIn: ["Blog: Hospital Discharge"],
      },
    ]);
  }

  if ((await EmailTemplate.countDocuments()) === 0) {
    await EmailTemplate.insertMany([
      {
        name: "Care plan and quote",
        subject: "Your care plan and quote from IMAC At Home",
        body: "Hi {{first_name}},\n\nThank you for speaking with us. Based on our call, here is the recommended plan for {{service}}:\n\n• Duration: \n• Shift: \n• Package price: ₹\n\nReply to this email or call +91 74997 86044 to confirm.\n\nRegards,\n{{owner}}\nIMAC At Home",
      },
      {
        name: "Assessment visit confirmed",
        subject: "Assessment visit confirmed, {{first_name}}",
        body: "Hi {{first_name}},\n\nYour free assessment visit in {{area}} is confirmed for [date, time]. Our nurse will carry ID and a verification letter.\n\nRegards,\n{{owner}}",
      },
      {
        name: "Could not reach you",
        subject: "We tried calling you, {{first_name}}",
        body: "Hi {{first_name}},\n\nWe tried calling you on {{phone}} about your {{service}} request but couldn't get through. Please share a convenient time, or call us on +91 74997 86044.\n\nRegards,\nIMAC At Home",
      },
    ]);
  }

  if ((await AutomationConfig.countDocuments()) === 0) {
    await AutomationConfig.create({
      key: "default",
      leadEmail: {
        on: true,
        delay: 0,
        subject: "We've received your request, {{first_name}}",
        body: "Hi {{first_name}},\n\nThank you for contacting IMAC At Home about {{service}} in {{area}}. Your reference number is {{ref}}.\n\nA care coordinator will call you on {{phone}} within 30 minutes (8 am to 10 pm). For anything urgent, call +91 74997 86044.\n\nWarm regards,\nIMAC At Home Care Team",
      },
      teamAlert: {
        on: true,
        to: "info@imacathome.co.in",
        subject: "New lead {{ref}}: {{service}} · {{area}}",
        body: "Name: {{name}}\nPhone: {{phone}}\nEmail: {{email}}\nService: {{service}}\nArea: {{area}}\nSource: {{source}}\nMessage: {{message}}\n\nOpen in dashboard: /leads#{{ref}}",
      },
      whatsapp: {
        on: true,
        provider: "Interakt",
        apiKey: "",
        template: "lead_welcome_v1",
        body: "Hello {{first_name}}, thank you for reaching out to IMAC At Home for {{service}}. Your ref is {{ref}}. Our care coordinator will call you shortly. Reply here anytime.",
      },
      followUp: {
        on: false,
        hours: 24,
        body: "Hi {{first_name}}, just checking in on your {{service}} enquiry. Would you like us to schedule a free assessment visit this week?",
      },
    });
  }

  if ((await SiteSettings.countDocuments()) === 0) {
    await SiteSettings.create({
      key: "default",
      siteTitle: "IMAC At Home",
      domain: "imacathome.co.in",
      inbox: "info@imacathome.co.in",
      phone: "+91 74997 86044",
      wa: "+91 74997 86044",
      hours: "8 am – 10 pm, all days",
      address: "Mumbai (service area: Mumbai, Thane, Andheri, Navi Mumbai, Panvel)",
      theme: "light",
      navigation: {
        announcement:
          "24×7 Care Helpline across Mumbai, Thane & Navi Mumbai · Coordinator call-back in 30 mins",
        header: [
          { id: "nav-1", label: "Home", target: "home", visible: true },
          { id: "nav-2", label: "Services", target: "services", visible: true },
          { id: "nav-3", label: "Areas", target: "areas", visible: true },
          { id: "nav-4", label: "NRI Care", target: "nri", visible: true },
          { id: "nav-5", label: "Blog", target: "blog", visible: true },
          { id: "nav-6", label: "Policies", target: "policies", visible: true },
        ],
        footerPolicies: [
          "Privacy Policy",
          "Terms of Service",
          "Pro-Rata Refund Policy",
          "Staff Verification Standard",
        ],
      },
      homePlans: [
        {
          name: "Visit",
          desc: "Short clinical visits for injections, dressings and vitals checks.",
          features: ["Per-visit booking", "Trained nurse", "Doctor’s prescription followed"],
          isFeatured: false,
        },
        {
          name: "Shift care",
          desc: "Day or night shifts of nursing or attendant care.",
          features: ["12-hour shifts", "Verified caregiver", "Free replacement", "Daily updates"],
          isFeatured: true,
        },
        {
          name: "Monthly package",
          desc: "Prepaid long-term care with one dedicated coordinator.",
          features: ["24-hour live-in option", "Care coordinator", "Equipment add-ons", "Regular doctor sync"],
          isFeatured: false,
        },
      ],
      howItWorksSteps: [
        { step: 1, title: "Call or message", desc: "Tell us the patient’s condition and your area." },
        { step: 2, title: "Free assessment", desc: "Your coordinator confirms needs, shifts and budget." },
        { step: 3, title: "Caregiver matched", desc: "Profile shared before they arrive at your home." },
        { step: 4, title: "Care begins", desc: "Regular updates; replace anytime if unhappy." },
      ],
    });
  }

  if ((await BlogPost.countDocuments()) === 0) {
    await BlogPost.insertMany([
      {
        title: "7 Essential Things to Consider When Hiring a Home Healthcare Professional",
        slug: "7-essential-things-to-consider-when-hiring-a-home-healthcare-professional",
        cat: "Guides",
        status: "Published",
        featured: true,
        date: "2025-04-10",
        readTime: "5 min read",
        area: "Mumbai",
        author: "Rahul M.",
        kw: "hiring home healthcare professional",
        metaT: "Hiring a Home Nurse or Caregiver in Mumbai: 7 Checks | IMAC At Home",
        metaD:
          "Credentials, background checks, backup cover and more. A short checklist for families in Mumbai hiring a nurse or caregiver at home.",
        excerpt:
          "Credentials, verification, backup cover: what to check before a caregiver joins your household.",
        body: "## Review their credentials\nConfirm whether they are a registered nurse, trained caregiver or physiotherapist.\n\n## Background verification\nAlways go through a provider that performs thorough police and Aadhaar verification.\n\n## Ask about 24-hour replacement cover\nCare needs do not pause if a staff member falls ill. Confirm backup guarantees upfront.\n\n> Need care at home? Call +91 74997 86044",
        color: "#2F4164",
      },
      {
        title: "Patient Attendant vs. Home Nurse: How to Choose the Right Caregiver for Your Loved One",
        slug: "patient-attendant-vs-nurse-difference",
        subtitle:
          "Understand the distinct roles, clinical qualifications, daily tasks, and cost differences between a trained nurse and a general patient caretaker at home.",
        cat: "Clinical Guides",
        status: "Published",
        featured: true,
        date: "2026-11-22",
        publishDate: "November 22, 2026",
        updatedDate: "November 26, 2026",
        readTime: "7 min read",
        area: "Mumbai",
        author: "Dr. Priya Sharma, MD",
        kw: "patient attendant vs home nurse",
        metaT: "Patient Attendant vs Home Nurse: How to Choose | IMAC At Home",
        metaD:
          "Complete comparison of clinical duties, daily living tasks, and costs between a trained home nurse and a patient attendant in Mumbai.",
        excerpt:
          "Confused whether you need a qualified nurse or a patient attendant at home? Here is a complete comparison of clinical duties, daily activities, and cost implications.",
        keyTakeaways: [
          "Patient Attendants assist with Activities of Daily Living (ADLs) such as bathing, mobility, feeding, and hygiene.",
          "Home Nurses are registered nursing graduates qualified for IV drips, surgical wound dressings, catheterization, and Ryle's tube feeding.",
        ],
        color: "#07A6BD",
      },
      {
        title: "What to Arrange Before a Parent's Hospital Discharge",
        slug: "what-to-arrange-before-a-parents-hospital-discharge",
        cat: "Post-hospitalisation",
        status: "Draft",
        date: "2026-12-08",
        readTime: "4 min read",
        area: "Thane",
        author: "Rahul M.",
        kw: "hospital discharge checklist",
        excerpt:
          "Beds, medicines, a nurse schedule and the paperwork, sorted before the ambulance arrives.",
        body: "## Before discharge day\nCoordinate equipment delivery 24 hours ahead so the bedroom is ready.\n\n## Confirm medication reconciliation\nReview the discharge summary with your care coordinator.",
        color: "#07A6BD",
      },
      {
        title: "Home Nurse vs Extended Hospital Stay: A Cost Comparison",
        slug: "home-nurse-vs-extended-hospital-stay-a-cost-comparison",
        cat: "Nursing care",
        status: "Scheduled",
        date: "2026-12-15",
        readTime: "4 min read",
        area: "Mumbai",
        author: "Kshitij N.",
        kw: "home nurse cost mumbai",
        metaT: "Home Nurse vs Hospital Stay Cost in Mumbai (2026) | IMAC At Home",
        metaD:
          "Daily and weekly costs of a home nurse compared with a hospital room in Mumbai, and when home care makes sense.",
        excerpt: "What a week of nursing at home costs compared with an extra week in hospital.",
        body: "## The short answer\nFor stable step-down recovery, 24-hour home nursing often saves 40–55% compared with private hospital ward charges while reducing infection risk.\n\n> Need care at home? Call +91 74997 86044",
        color: "#1f9d6b",
      },
    ]);
  }

  if ((await Lead.countDocuments()) === 0) {
    const names = [
      "Anjali Deshmukh",
      "Rohan Kulkarni",
      "Farah Shaikh",
      "Vikram Iyer",
      "Sneha Patil",
      "Arjun Mehta",
      "Meera Nair",
      "Sanjay Gupta",
      "Pooja Joshi",
      "Nikhil Rao",
    ];
    const notes = [
      "Father, 78, post hip surgery. Needs nurse for 2 weeks.",
      "Mother recovering from stroke, needs physio 5 days a week.",
      "Need oxygen concentrator for 1 month.",
      "Living in Dubai, parents in Thane need daily caregiver.",
      "Newborn care for 3 weeks after delivery.",
    ];
    const staffNames = ["Kshitij N.", "Priya S.", "Rahul M."];

    const leadsToInsert = names.map((name, i) => {
      const created = new Date(now - (i * 0.9 + (i % 3) * 0.25) * 86400000);
      const status = i < 4 ? "New" : LEAD_STATUSES[(i * 7) % LEAD_STATUSES.length];
      const service = seedServices[(i * 3) % seedServices.length].title;
      const area = seedAreas[(i * 2) % seedAreas.length].name;
      const source = LEAD_SOURCES[(i * 5) % LEAD_SOURCES.length];
      const owner = staffNames[i % staffNames.length];

      const activity = [
        { t: created, k: "in", x: `Enquiry received via ${source}` },
        { t: new Date(+created + 40000), k: "em", x: "Auto email: Thank-you acknowledgement sent" },
        { t: new Date(+created + 42000), k: "wa", x: "Auto WhatsApp: Welcome message sent" },
        { t: new Date(+created + 45000), k: "al", x: "Team alert emailed to info@imacathome.co.in" },
      ];
      if (status !== "New") {
        activity.push({
          t: new Date(+created + 3600000 * 2),
          k: "st",
          x: `Status changed to ${status} by ${owner}`,
        });
      }

      return {
        ref: `IMC-${1080 + names.length - i}`,
        name,
        phone: `+91 9${String(820000000 + i * 137913).slice(0, 9)}`,
        email: `${name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/\.$/, "")}@example.com`,
        service,
        area,
        source,
        status,
        owner,
        created,
        message: notes[i % notes.length],
        nri: i % 4 === 3,
        value: status === "Converted" ? [12000, 18500, 32000][i % 3] : 0,
        activity,
      };
    });

    await Lead.insertMany(leadsToInsert);

    if ((await ActivityLog.countDocuments()) === 0) {
      const logEntries = [
        { t: new Date(now - 1800000), k: "cms", x: "Home Page hero & trust badges updated by Rahul M.", actor: "Rahul M." },
      ];
      for (const l of leadsToInsert.slice(0, 5)) {
        logEntries.push(
          { t: l.activity[1].t, k: "em", x: `Thank-you email → ${l.name}`, leadRef: l.ref },
          { t: l.activity[2].t, k: "wa", x: `WhatsApp welcome → ${l.name}`, leadRef: l.ref },
          { t: l.activity[3].t, k: "al", x: `Team alert for ${l.ref}`, leadRef: l.ref }
        );
      }
      await ActivityLog.insertMany(logEntries);
    }
  }

  return {
    services: await Service.countDocuments(),
    areas: await Area.countDocuments(),
    pages: await Page.countDocuments(),
    posts: await BlogPost.countDocuments(),
    leads: await Lead.countDocuments(),
    templates: await EmailTemplate.countDocuments(),
  };
};
