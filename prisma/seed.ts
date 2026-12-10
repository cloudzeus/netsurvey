import "dotenv/config"
import { PrismaClient, Prisma, MasterCategory, SoftwareType, WebCategory, DigitalToolType, IotTech, SurveySection, QuestionType } from "@prisma/client"
import bcrypt from "bcryptjs"
import { RESOURCE_KEYS } from "../lib/rbac-resources"
import { builtinPerm } from "../lib/rbac-builtins"

const db = new PrismaClient()

async function main() {
  // ─── Admin user ───────────────────────────────────────────────────────────────
  const email = process.env.SEED_ADMIN_EMAIL
  const password = process.env.SEED_ADMIN_PASSWORD

  if (!email || !password) {
    throw new Error("SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in .env")
  }

  const hash = await bcrypt.hash(password, 12)

  const user = await db.user.upsert({
    where: { email },
    create: {
      email,
      name: "Giannis Kozyris",
      password: hash,
      role: "ADMIN",
      emailVerified: new Date(),
    },
    update: {
      password: hash,
      role: "ADMIN",
    },
  })

  console.log(`✓ Super admin seeded: ${user.email} (role: ${user.role})`)

  // ─── Service connections (credential store) ─────────────────────────────────────
  // Generic per-service credentials read from env, used by geocode / AI helpers.
  const serviceConnections: { type: string; name: string; apiKey?: string }[] = [
    { type: "GEOCODE_MAPS", name: "Geocode Maps", apiKey: process.env.GEOCODE_API },
    { type: "DEEPSEEK",     name: "DeepSeek AI",  apiKey: process.env.DEEPSEEK_API_KEY },
    { type: "BRAVE_SEARCH", name: "Brave Search", apiKey: process.env.BRAVE_API_KEY },
  ]
  for (const sc of serviceConnections) {
    if (!sc.apiKey) continue
    const existing = await db.connection.findFirst({ where: { type: sc.type } })
    if (existing) {
      await db.connection.update({ where: { id: existing.id }, data: { credentials: { apiKey: sc.apiKey }, isActive: true } })
    } else {
      await db.connection.create({ data: { type: sc.type, name: sc.name, credentials: { apiKey: sc.apiKey }, isActive: true } })
    }
  }
  console.log(`✓ Service connections seeded`)

  // ─── Master Options ───────────────────────────────────────────────────────────

  const brands: { name: string; categories: MasterCategory[] }[] = [
    { name: "Cisco",       categories: [MasterCategory.NETWORKING] },
    { name: "Ubiquiti",    categories: [MasterCategory.NETWORKING] },
    { name: "Mikrotik",    categories: [MasterCategory.NETWORKING] },
    { name: "HPE Aruba",   categories: [MasterCategory.NETWORKING] },
    { name: "Fortinet",    categories: [MasterCategory.SECURITY]   },
    { name: "Sophos",      categories: [MasterCategory.SECURITY]   },
    { name: "Palo Alto",   categories: [MasterCategory.SECURITY]   },
    { name: "Check Point", categories: [MasterCategory.SECURITY]   },
    { name: "Dell",        categories: [MasterCategory.COMPUTING]  },
    { name: "HP",          categories: [MasterCategory.COMPUTING, MasterCategory.NETWORKING] },
    { name: "Lenovo",      categories: [MasterCategory.COMPUTING]  },
    { name: "Synology",    categories: [MasterCategory.STORAGE]    },
    { name: "QNAP",        categories: [MasterCategory.STORAGE]    },
    { name: "APC",         categories: [MasterCategory.POWER]      },
    { name: "Eaton",       categories: [MasterCategory.POWER]      },
    // ── VOIP Hardware ──────────────────────────────────────────────────────────
    { name: "Yealink",     categories: [MasterCategory.VOIP]       },
    { name: "Poly",        categories: [MasterCategory.VOIP]       },
    { name: "Snom",        categories: [MasterCategory.VOIP]       },
    { name: "Gigaset",     categories: [MasterCategory.VOIP]       },
    { name: "Fanvil",      categories: [MasterCategory.VOIP]       },
    { name: "Grandstream", categories: [MasterCategory.VOIP]       },
  ]
  for (const b of brands) {
    await db.brand.upsert({
      where:  { name: b.name },
      update: { categories: b.categories },
      create: { name: b.name, categories: b.categories },
    })
  }
  console.log(`✓ ${brands.length} brands seeded`)

  const assetTypes = [
    { name: "Firewall",               category: MasterCategory.SECURITY   },
    { name: "Managed Switch",         category: MasterCategory.NETWORKING },
    { name: "Wireless Access Point",  category: MasterCategory.NETWORKING },
    { name: "Physical Server",        category: MasterCategory.COMPUTING  },
    { name: "Virtual Server",         category: MasterCategory.COMPUTING  },
    { name: "NAS Storage",            category: MasterCategory.STORAGE    },
    { name: "UPS",                    category: MasterCategory.POWER      },
    { name: "IP Camera",              category: MasterCategory.IOT        },
  ]
  for (const t of assetTypes) {
    await db.assetType.upsert({ where: { name: t.name }, update: {}, create: t })
  }
  console.log(`✓ ${assetTypes.length} asset types seeded`)

  // ─── Software Vendors + Products ─────────────────────────────────────────────

  type VendorSeed = { name: string; products: { name: string; type: SoftwareType }[] }

  const vendorSeeds: VendorSeed[] = [
    {
      name: "Entersoft",
      products: [
        { name: "Entersoft Business Suite", type: SoftwareType.ERP         },
        { name: "Entersoft Expert",          type: SoftwareType.ERP         },
        { name: "Entersoft CRM",             type: SoftwareType.CRM         },
        { name: "Entersoft Retail",          type: SoftwareType.RETAIL      },
        { name: "Entersoft WMS",             type: SoftwareType.WMS         },
        { name: "Entersoft Mobile SFA",      type: SoftwareType.MOBILE_SFA  },
        { name: "Entersoft e-Invoicing",     type: SoftwareType.E_INVOICING },
        { name: "Entersoft e-Commerce",      type: SoftwareType.E_COMMERCE  },
        { name: "Entersoft HR/Payroll",      type: SoftwareType.HR_PAYROLL  },
      ],
    },
    {
      name: "SoftOne",
      products: [
        { name: "Soft1 ERP (Series 5/6)",             type: SoftwareType.ERP         },
        { name: "Soft1 Open Enterprise",               type: SoftwareType.ERP         },
        { name: "SoftOne GO",                          type: SoftwareType.ERP         },
        { name: "Soft1 CRM",                           type: SoftwareType.CRM         },
        { name: "Soft1 SFA (Mobile)",                  type: SoftwareType.MOBILE_SFA  },
        { name: "Soft1 WMS",                           type: SoftwareType.WMS         },
        { name: "Soft1 Retail",                        type: SoftwareType.RETAIL      },
        { name: "E-Invoicing (Prosvasis/SoftOne)",     type: SoftwareType.E_INVOICING },
        { name: "Soft1 BI",                            type: SoftwareType.BI_ANALYTICS},
      ],
    },
    {
      name: "SAP",
      products: [
        { name: "SAP S/4HANA",    type: SoftwareType.ERP },
        { name: "SAP Business One", type: SoftwareType.ERP },
      ],
    },
    {
      name: "Microsoft",
      products: [
        { name: "Microsoft Dynamics 365",  type: SoftwareType.ERP          },
        { name: "Microsoft 365",           type: SoftwareType.PRODUCTIVITY  },
      ],
    },
    {
      name: "Odoo",
      products: [
        { name: "Odoo ERP",  type: SoftwareType.ERP },
        { name: "Odoo CRM",  type: SoftwareType.CRM },
      ],
    },
    {
      name: "Salesforce",
      products: [
        { name: "Salesforce CRM",   type: SoftwareType.CRM },
      ],
    },
    {
      name: "HubSpot",
      products: [
        { name: "HubSpot CRM",   type: SoftwareType.CRM },
      ],
    },
    {
      name: "Veeam",
      products: [
        { name: "Veeam Backup & Replication", type: SoftwareType.BACKUP },
      ],
    },
    {
      name: "CrowdStrike",
      products: [
        { name: "CrowdStrike Falcon", type: SoftwareType.CYBERSECURITY },
      ],
    },
    {
      name: "OpenAI",
      products: [
        { name: "ChatGPT / OpenAI API", type: SoftwareType.AI_TOOL },
      ],
    },
  ]

  let totalProducts = 0
  for (const vs of vendorSeeds) {
    const vendor = await db.softwareVendor.upsert({
      where: { name: vs.name },
      update: {},
      create: { name: vs.name },
    })
    for (const p of vs.products) {
      await db.softwareProduct.upsert({
        where: { name: p.name },
        update: {},
        create: { name: p.name, type: p.type, vendorId: vendor.id },
      })
      totalProducts++
    }
  }
  console.log(`✓ ${vendorSeeds.length} software vendors + ${totalProducts} products seeded`)

  // ─── Web Platforms ────────────────────────────────────────────────────────────

  const webPlatforms = [
    { name: "WordPress",                  category: WebCategory.CMS,                  isSaaS: false },
    { name: "Wix",                        category: WebCategory.CMS,                  isSaaS: true  },
    { name: "Squarespace",                category: WebCategory.CMS,                  isSaaS: true  },
    { name: "Webflow",                    category: WebCategory.CMS,                  isSaaS: true  },
    { name: "Drupal",                     category: WebCategory.CMS,                  isSaaS: false },
    { name: "Joomla",                     category: WebCategory.CMS,                  isSaaS: false },
    { name: "Shopify",                    category: WebCategory.ECOMMERCE,            isSaaS: true  },
    { name: "WooCommerce",                category: WebCategory.ECOMMERCE,            isSaaS: false },
    { name: "Magento (Adobe Commerce)",   category: WebCategory.ECOMMERCE,            isSaaS: false },
    { name: "BigCommerce",                category: WebCategory.ECOMMERCE,            isSaaS: true  },
    { name: "PrestaShop",                 category: WebCategory.ECOMMERCE,            isSaaS: false },
    { name: "Skroutz Store",              category: WebCategory.ECOMMERCE,            isSaaS: true  },
    { name: "Contentful",                 category: WebCategory.HEADLESS_CMS,         isSaaS: true  },
    { name: "Strapi",                     category: WebCategory.HEADLESS_CMS,         isSaaS: false },
    { name: "Sanity",                     category: WebCategory.HEADLESS_CMS,         isSaaS: true  },
    { name: "Unbounce",                   category: WebCategory.LANDING_PAGE_BUILDER, isSaaS: true  },
    { name: "Leadpages",                  category: WebCategory.LANDING_PAGE_BUILDER, isSaaS: true  },
  ]
  for (const wp of webPlatforms) {
    await db.webPlatform.upsert({ where: { name: wp.name }, update: {}, create: wp })
  }
  console.log(`✓ ${webPlatforms.length} web platforms seeded`)

  // ─── Digital Tools ────────────────────────────────────────────────────────────

  const digitalTools = [
    { name: "Google Analytics 4 (GA4)",  type: DigitalToolType.ANALYTICS            },
    { name: "Matomo Analytics",           type: DigitalToolType.ANALYTICS            },
    { name: "Plausible Analytics",        type: DigitalToolType.ANALYTICS            },
    { name: "Semrush",                    type: DigitalToolType.SEO_SUITE            },
    { name: "Ahrefs",                     type: DigitalToolType.SEO_SUITE            },
    { name: "Moz Pro",                    type: DigitalToolType.SEO_SUITE            },
    { name: "Google Search Console",      type: DigitalToolType.SEO_SUITE            },
    { name: "Meta Pixel (Facebook)",      type: DigitalToolType.ADS_PLATFORM         },
    { name: "Google Ads / Tag Manager",   type: DigitalToolType.ADS_PLATFORM         },
    { name: "TikTok Pixel",               type: DigitalToolType.ADS_PLATFORM         },
    { name: "Hotjar",                     type: DigitalToolType.HEATMAP_UX           },
    { name: "Lucky Orange",               type: DigitalToolType.HEATMAP_UX           },
    { name: "Microsoft Clarity",          type: DigitalToolType.HEATMAP_UX           },
    { name: "HubSpot Marketing Hub",      type: DigitalToolType.MARKETING_AUTOMATION },
    { name: "Mailchimp",                  type: DigitalToolType.MARKETING_AUTOMATION },
    { name: "ActiveCampaign",             type: DigitalToolType.MARKETING_AUTOMATION },
  ]
  for (const dt of digitalTools) {
    await db.digitalTool.upsert({ where: { name: dt.name }, update: {}, create: dt })
  }
  console.log(`✓ ${digitalTools.length} digital tools seeded`)

  // ─── IoT Categories + Products (Milesight) ────────────────────────────────────

  const iotCategories = [
    { name: "LoRaWAN Gateways" },
    { name: "Environmental Sensing (IAQ)" },
    { name: "Smart Building & Occupancy" },
    { name: "AI People Counting (Vision)" },
    { name: "AI Security & Traffic (Vision)" },
    { name: "Industrial & Agriculture" },
  ]

  const catMap: Record<string, number> = {}
  for (const cat of iotCategories) {
    const c = await db.iotCategory.upsert({ where: { name: cat.name }, update: {}, create: cat })
    catMap[c.name] = c.id
  }
  console.log(`✓ ${iotCategories.length} IoT categories seeded`)

  const iotProducts = [
    { modelName: "UG65",             category: "LoRaWAN Gateways",               technology: IotTech.LORAWAN,    description: "Indoor Semi-Industrial Gateway" },
    { modelName: "UG67",             category: "LoRaWAN Gateways",               technology: IotTech.LORAWAN,    description: "Outdoor IP67 Gateway" },
    { modelName: "SG50",             category: "LoRaWAN Gateways",               technology: IotTech.LORAWAN,    description: "Solar Powered Gateway" },
    { modelName: "AM307",            category: "Environmental Sensing (IAQ)",     technology: IotTech.LORAWAN,    description: "7-in-1 IAQ Sensor with E-ink" },
    { modelName: "AM103",            category: "Environmental Sensing (IAQ)",     technology: IotTech.LORAWAN,    description: "3-in-1 IAQ Sensor" },
    { modelName: "AM319",            category: "Environmental Sensing (IAQ)",     technology: IotTech.LORAWAN,    description: "9-in-1 Indoor Ambience Sensor" },
    { modelName: "VS341",            category: "Smart Building & Occupancy",      technology: IotTech.LORAWAN,    description: "Desk & Seat Occupancy Sensor" },
    { modelName: "WS203",            category: "Smart Building & Occupancy",      technology: IotTech.LORAWAN,    description: "PIR & Light Occupancy Sensor" },
    { modelName: "VS133",            category: "AI People Counting (Vision)",     technology: IotTech.AI_VISION,  description: "AI ToF People Counting Sensor" },
    { modelName: "VS121",            category: "AI People Counting (Vision)",     technology: IotTech.AI_VISION,  description: "AI Workplace Occupancy Sensor" },
    { modelName: "VS135",            category: "AI People Counting (Vision)",     technology: IotTech.AI_VISION,  description: "AI 3D People Counter with Heatmap" },
    { modelName: "X1 Sensing Camera",   category: "AI Security & Traffic (Vision)", technology: IotTech.AI_VISION,  description: "Indoor AI Sensing Camera" },
    { modelName: "TrafficX Series",     category: "AI Security & Traffic (Vision)", technology: IotTech.AI_VISION,  description: "AI Road Traffic Enforcement Camera" },
    { modelName: "Pro Bullet Plus 5G",  category: "AI Security & Traffic (Vision)", technology: IotTech.FIVE_G,     description: "5G AIoT Motorized Pro Bullet Plus" },
    { modelName: "EM500-CO2",        category: "Industrial & Agriculture",        technology: IotTech.LORAWAN,    description: "Outdoor CO2 & Environment Sensor" },
    { modelName: "EM300-SLD",        category: "Industrial & Agriculture",        technology: IotTech.LORAWAN,    description: "Spot Leak Detection Sensor" },
    { modelName: "EM500-SMT",        category: "Industrial & Agriculture",        technology: IotTech.LORAWAN,    description: "Soil Moisture & Temperature Sensor" },
  ]

  for (const p of iotProducts) {
    await db.iotProduct.upsert({
      where: { modelName: p.modelName },
      update: {},
      create: { modelName: p.modelName, description: p.description, technology: p.technology, categoryId: catMap[p.category] },
    })
  }
  console.log(`✓ ${iotProducts.length} IoT products seeded`)

  // ─── Survey Question Library ─────────────────────────────────────────────────

  // optionsSource format: "<model>" or "<model>:<filter>"
  // Supported sources (resolved at runtime by the API):
  //   software_vendor              → SoftwareVendor.findMany()
  //   software_product:<type>      → SoftwareProduct.findMany({ where: { type } })
  //   web_platform                 → WebPlatform.findMany()
  //   web_platform:<category>      → WebPlatform.findMany({ where: { category } })
  //   digital_tool                 → DigitalTool.findMany()
  //   brand:<category>             → Brand.findMany({ where: { category } })
  //   iot_category                 → IotCategory.findMany()
  //   iot_product:<technology>     → IotProduct.findMany({ where: { technology } })
  // null → use static options JSON

  type QuestionSeed = {
    section: SurveySection
    key: string
    label: string
    type: QuestionType
    order: number
    optionsSource?: string
    options?: string[]
  }

  const surveyQuestions: QuestionSeed[] = [
    // ── SOFTWARE ──────────────────────────────────────────────────────────────
    {
      section: SurveySection.SOFTWARE,
      key: "erp_vendor",
      label: "Primary ERP Vendor",
      type: QuestionType.DROPDOWN,
      order: 1,
      optionsSource: "software_vendor",
    },
    {
      section: SurveySection.SOFTWARE,
      key: "erp_product",
      label: "ERP Product",
      type: QuestionType.DROPDOWN,
      order: 2,
      optionsSource: "software_product:ERP",
    },
    {
      section: SurveySection.SOFTWARE,
      key: "erp_modules",
      label: "Active ERP Modules",
      type: QuestionType.MULTI_SELECT,
      order: 3,
      // Static — module types are not a master table, just categories
      options: ["CRM", "WMS", "Retail / POS", "Mobile SFA", "E-Invoicing (AADE)", "HR / Payroll", "BI / Analytics", "E-Commerce connector"],
    },
    {
      section: SurveySection.SOFTWARE,
      key: "erp_users_count",
      label: "Number of ERP Users",
      type: QuestionType.NUMBER,
      order: 4,
    },
    {
      section: SurveySection.SOFTWARE,
      key: "crm_product",
      label: "CRM Tool in use",
      type: QuestionType.DROPDOWN,
      order: 5,
      optionsSource: "software_product:CRM",
    },
    {
      section: SurveySection.SOFTWARE,
      key: "productivity_product",
      label: "Productivity Suite",
      type: QuestionType.DROPDOWN,
      order: 6,
      optionsSource: "software_product:PRODUCTIVITY",
    },
    {
      section: SurveySection.SOFTWARE,
      key: "backup_product",
      label: "Backup Solution",
      type: QuestionType.DROPDOWN,
      order: 7,
      optionsSource: "software_product:BACKUP",
    },
    {
      section: SurveySection.SOFTWARE,
      key: "cybersecurity_products",
      label: "Cybersecurity / Endpoint Tools",
      type: QuestionType.MULTI_SELECT,
      order: 8,
      optionsSource: "software_product:CYBERSECURITY",
    },
    {
      section: SurveySection.SOFTWARE,
      key: "ai_tools_in_use",
      label: "AI Tools in use",
      type: QuestionType.MULTI_SELECT,
      order: 9,
      optionsSource: "software_product:AI_TOOL",
    },
    {
      section: SurveySection.SOFTWARE,
      key: "einvoicing_active",
      label: "E-Invoicing (MyDATA / AADE) active?",
      type: QuestionType.BOOLEAN,
      order: 10,
    },
    // ── SOFTWARE deep-dive (version lag, module utilisation, manual effort) ───
    {
      section: SurveySection.SOFTWARE,
      key: "sw_erp_db_size",
      label: "Approximate ERP Database Size",
      type: QuestionType.DROPDOWN,
      order: 11,
      options: ["< 10GB", "10GB - 50GB", "50GB+", "Unknown"],
    },
    {
      section: SurveySection.SOFTWARE,
      key: "sw_mydata_sync",
      label: "Status of AADE/myDATA Synchronization",
      type: QuestionType.DROPDOWN,
      order: 12,
      options: ["Fully Automated", "Semi-Manual", "Requires Provider (E-Invoicing)"],
    },
    {
      section: SurveySection.SOFTWARE,
      key: "sw_mobile_usage",
      label: "Are Mobile SFA/Warehouse apps used?",
      type: QuestionType.BOOLEAN,
      order: 13,
    },
    {
      section: SurveySection.SOFTWARE,
      key: "sw_custom_reports",
      label: "Does the staff use Excel for tasks the ERP could do?",
      type: QuestionType.BOOLEAN,
      order: 14,
    },
    {
      section: SurveySection.SOFTWARE,
      key: "software_pain_points",
      label: "Main software pain points / needs",
      type: QuestionType.TEXT,
      order: 15,
    },

    // ── WEB & E-COMMERCE ──────────────────────────────────────────────────────
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "web_cms_platform",
      label: "Current Website / CMS Platform",
      type: QuestionType.DROPDOWN,
      order: 1,
      optionsSource: "web_platform:CMS",
    },
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "ecommerce_active",
      label: "Is E-commerce enabled?",
      type: QuestionType.BOOLEAN,
      order: 2,
    },
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "ecommerce_platform",
      label: "E-Commerce Platform",
      type: QuestionType.DROPDOWN,
      order: 3,
      optionsSource: "web_platform:ECOMMERCE",
    },
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "ecommerce_erp_sync",
      label: "E-Commerce ↔ ERP Integration active?",
      type: QuestionType.BOOLEAN,
      order: 4,
    },
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "digital_analytics_tools",
      label: "Analytics Tools in use",
      type: QuestionType.MULTI_SELECT,
      order: 5,
      optionsSource: "digital_tool:ANALYTICS",
    },
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "digital_ads_tools",
      label: "Ad / Tracking Platforms in use",
      type: QuestionType.MULTI_SELECT,
      order: 6,
      optionsSource: "digital_tool:ADS_PLATFORM",
    },
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "digital_seo_tools",
      label: "SEO Tools in use",
      type: QuestionType.MULTI_SELECT,
      order: 7,
      optionsSource: "digital_tool:SEO_SUITE",
    },
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "digital_marketing_tools",
      label: "Marketing Automation in use",
      type: QuestionType.MULTI_SELECT,
      order: 8,
      optionsSource: "digital_tool:MARKETING_AUTOMATION",
    },
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "marketplace_presence",
      label: "Marketplace presence",
      type: QuestionType.MULTI_SELECT,
      order: 9,
      // Static — no master table for marketplaces
      options: ["Skroutz", "BestPrice", "Amazon.gr", "eBay", "Public.gr", "None"],
    },
    // ── WEB deep-dive (integration, performance, revenue risk) ───────────────
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "web_erp_integration",
      label: "Web-to-ERP Inventory Sync Frequency",
      type: QuestionType.DROPDOWN,
      order: 10,
      options: ["Real-time", "Hourly", "Daily", "Manual Update"],
    },
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "web_payment_providers",
      label: "Current Payment Gateways",
      type: QuestionType.MULTI_SELECT,
      order: 11,
      options: ["Everypay", "Viva Wallet", "Stripe", "PayPal", "Bank Transfer Only"],
    },
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "web_page_speed",
      label: "Average Mobile Load Time (observed)",
      type: QuestionType.DROPDOWN,
      order: 12,
      options: ["< 2s (Excellent)", "2s-5s (Average)", "> 5s (Poor)"],
    },
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "web_marketing_consent",
      label: "GDPR-Compliant Cookie/Consent Management?",
      type: QuestionType.BOOLEAN,
      order: 13,
    },
    {
      section: SurveySection.WEB_ECOMMERCE,
      key: "web_pain_points",
      label: "Main web / digital pain points",
      type: QuestionType.TEXT,
      order: 14,
    },

    // ── IOT & AI ──────────────────────────────────────────────────────────────
    {
      section: SurveySection.IOT_AI,
      key: "iot_categories_interest",
      label: "IoT / Smart Building areas of interest",
      type: QuestionType.MULTI_SELECT,
      order: 1,
      optionsSource: "iot_category",
    },
    {
      section: SurveySection.IOT_AI,
      key: "lorawan_gateways",
      label: "LoRaWAN Gateways in use",
      type: QuestionType.MULTI_SELECT,
      order: 2,
      optionsSource: "iot_product:LORAWAN",
    },
    {
      section: SurveySection.IOT_AI,
      key: "ai_vision_products",
      label: "AI Vision / Computer Vision devices needed",
      type: QuestionType.MULTI_SELECT,
      order: 3,
      optionsSource: "iot_product:AI_VISION",
    },
    {
      section: SurveySection.IOT_AI,
      key: "iot_platform",
      label: "IoT Platform / Dashboard",
      type: QuestionType.DROPDOWN,
      order: 4,
      // Static — no master table for IoT cloud platforms
      options: ["Milesight DeviceHub", "The Things Network", "AWS IoT", "Azure IoT Hub", "Custom", "None"],
    },
    // ── IoT deep-dive (Milesight deployment, Vision ROI) ─────────────────────
    {
      section: SurveySection.IOT_AI,
      key: "iot_milesight_range",
      label: "Coverage area for LoRaWAN (m²)",
      type: QuestionType.NUMBER,
      order: 5,
    },
    {
      section: SurveySection.IOT_AI,
      key: "iot_vision_lighting",
      label: "Ambient Lighting Condition for AI Vision",
      type: QuestionType.DROPDOWN,
      order: 6,
      options: ["Constant/Indoor", "Variable Outdoor", "Low Light/Infrared required"],
    },
    {
      section: SurveySection.IOT_AI,
      key: "iot_alert_type",
      label: "How should IoT alerts be received?",
      type: QuestionType.MULTI_SELECT,
      order: 7,
      options: ["Email", "SMS", "Push Notification", "ERP Dashboard Integration"],
    },
    {
      section: SurveySection.IOT_AI,
      key: "ai_data_privacy",
      label: "Is AI Video Analytics strictly anonymous (ToF)?",
      type: QuestionType.BOOLEAN,
      order: 8,
    },
    {
      section: SurveySection.IOT_AI,
      key: "iot_pain_points",
      label: "Main IoT / AI pain points or requirements",
      type: QuestionType.TEXT,
      order: 9,
    },

    // ── HARDWARE & NETWORK ────────────────────────────────────────────────────
    // Deactivated — replaced by DEVICE_LIST equivalents below
    { section: SurveySection.HARDWARE_NETWORK, key: "firewall_brand",  label: "Perimeter Security (Firewall) Brand",  type: QuestionType.DROPDOWN,      order: 1,  optionsSource: "brand:SECURITY",  isActive: false },
    { section: SurveySection.HARDWARE_NETWORK, key: "switching_brand", label: "Core Switching / Networking Brand",     type: QuestionType.DROPDOWN,      order: 2,  optionsSource: "brand:NETWORKING", isActive: false },
    { section: SurveySection.HARDWARE_NETWORK, key: "wifi_brand",      label: "Wi-Fi / Wireless Brand",               type: QuestionType.DROPDOWN,      order: 3,  optionsSource: "brand:NETWORKING", isActive: false },
    { section: SurveySection.HARDWARE_NETWORK, key: "server_count",    label: "Number of Physical Servers",           type: QuestionType.NUMBER,        order: 4,  isActive: false },
    { section: SurveySection.HARDWARE_NETWORK, key: "server_brand",    label: "Server Brand(s)",                      type: QuestionType.MULTI_SELECT,  order: 5,  optionsSource: "brand:COMPUTING",  isActive: false },
    { section: SurveySection.HARDWARE_NETWORK, key: "nas_brand",       label: "NAS / Storage Brand",                  type: QuestionType.DROPDOWN,      order: 7,  optionsSource: "brand:STORAGE",    isActive: false },
    { section: SurveySection.HARDWARE_NETWORK, key: "ups_brand",       label: "UPS / Power Protection Brand",         type: QuestionType.DROPDOWN,      order: 8,  optionsSource: "brand:POWER",      isActive: false },

    // ── DEVICE_LIST — per-device inventory with brand/model/serial/location/IP ─
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "firewall_devices",
      label: "Firewall / Perimeter Security Devices",
      type: QuestionType.DEVICE_LIST,
      order: 1,
      options: { hasIp: true } as any,
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "switching_devices",
      label: "Network Switches",
      type: QuestionType.DEVICE_LIST,
      order: 2,
      options: { hasIp: true } as any,
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "wifi_devices",
      label: "Wi-Fi Access Points",
      type: QuestionType.DEVICE_LIST,
      order: 3,
      options: { hasIp: true } as any,
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "server_devices",
      label: "Physical Servers",
      type: QuestionType.DEVICE_LIST,
      order: 4,
      options: { hasIp: true } as any,
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "nas_devices",
      label: "NAS / Storage Devices",
      type: QuestionType.DEVICE_LIST,
      order: 5,
      options: { hasIp: true } as any,
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "ups_devices",
      label: "UPS / Power Protection Units",
      type: QuestionType.DEVICE_LIST,
      order: 6,
      options: { hasIp: false } as any,
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "workstation_count",
      label: "Number of Workstations / Desktops",
      type: QuestionType.NUMBER,
      order: 7,
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "virtualization",
      label: "Virtualization Platform",
      type: QuestionType.DROPDOWN,
      order: 8,
      // Static — no master table for hypervisors
      options: ["VMware vSphere / ESXi", "Hyper-V", "Proxmox VE", "Nutanix", "None (bare metal only)"],
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "cloud_services",
      label: "Cloud Services in use",
      type: QuestionType.MULTI_SELECT,
      order: 10,
      // Static — no master table for cloud providers
      options: ["Microsoft Azure", "AWS", "Google Cloud", "Hetzner / OVH", "Local colocation only", "None"],
    },
    // ── HARDWARE deep-dive (redundancy, lifecycle, bottlenecks) ──────────────
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "hw_internet_failover",
      label: "Is there a secondary ISP (Failover) or 5G backup?",
      type: QuestionType.BOOLEAN,
      order: 11,
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "hw_switching_speed",
      label: "Core Switch Backplane Speed",
      type: QuestionType.DROPDOWN,
      order: 12,
      options: ["1Gbps (Standard)", "10Gbps (Fiber Backbone)", "Legacy/Mixed"],
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "hw_server_storage_type",
      label: "Server Storage Architecture",
      type: QuestionType.DROPDOWN,
      order: 13,
      options: ["Local RAID", "NAS/SAN (Shared)", "Cloud Native", "No Redundancy"],
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "hw_wifi_security",
      label: "Wireless Authentication Method",
      type: QuestionType.DROPDOWN,
      order: 14,
      options: ["Shared WPA2 Key", "WPA3 Enterprise (RADIUS)", "Open/Unsecured"],
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "hw_backup_retention",
      label: "Backup Retention Policy (RPO)",
      type: QuestionType.DROPDOWN,
      order: 15,
      options: ["Last 24 hours only", "7-Day Rotation", "3-2-1 Rule (Local+Offsite+Cloud)"],
    },
    {
      section: SurveySection.HARDWARE_NETWORK,
      key: "hardware_pain_points",
      label: "Main hardware / network pain points",
      type: QuestionType.TEXT,
      order: 16,
    },

    // ── VOIP TELEPHONY ────────────────────────────────────────────────────────

    // --- Current Telephony ---
    {
      section: SurveySection.VOIP,
      key: "voip_current_system",
      label: "Current Phone System Type",
      type: QuestionType.DROPDOWN,
      order: 1,
      options: ["Legacy PBX (Analog/ISDN)", "On-Premise IP-PBX", "Hosted/Cloud VOIP", "Mobile Only"],
    },
    {
      section: SurveySection.VOIP,
      key: "voip_number_porting",
      label: "How many numbers need to be ported (LNP)?",
      type: QuestionType.NUMBER,
      order: 2,
    },

    // --- Network Readiness ---
    {
      section: SurveySection.VOIP,
      key: "voip_qos_enabled",
      label: "Does current networking gear support Quality of Service (QoS)?",
      type: QuestionType.BOOLEAN,
      order: 3,
    },
    {
      section: SurveySection.VOIP,
      key: "voip_poe_switches",
      label: "Are current switches PoE (Power over Ethernet)?",
      type: QuestionType.BOOLEAN,
      order: 4,
    },
    {
      section: SurveySection.VOIP,
      key: "voip_upload_bandwidth",
      label: "Measured Upload Speed (Mbps)",
      type: QuestionType.NUMBER,
      order: 5,
    },

    // --- Device & User Personas ---
    {
      section: SurveySection.VOIP,
      key: "voip_handset_count",
      label: "Total Physical Handsets Required",
      type: QuestionType.NUMBER,
      order: 6,
    },
    {
      section: SurveySection.VOIP,
      key: "voip_softphone_users",
      label: "Number of users requiring Mobile/PC apps (Softphones)",
      type: QuestionType.NUMBER,
      order: 7,
    },

    // --- Legacy / Hidden Triggers ---
    {
      section: SurveySection.VOIP,
      key: "voip_analog_devices",
      label: "Legacy Analog Devices (Elevators, Alarms, Fax, Door Entry)",
      type: QuestionType.MULTI_SELECT,
      order: 8,
      options: ["Elevator Phone", "Fire Alarm Line", "Analog Fax Machine", "Intercom/Gate"],
    },
    {
      section: SurveySection.VOIP,
      key: "voip_ivr_complexity",
      label: "Call Routing Needs",
      type: QuestionType.MULTI_SELECT,
      order: 9,
      options: ["Simple Auto-Attendant", "Hunt Groups", "Call Queuing (Call Center)", "CRM Integration (Pop-up)"],
    },

    // --- Hardware Preferences ---
    {
      section: SurveySection.VOIP,
      key: "voip_preferred_brand",
      label: "Preferred VOIP Hardware Brand",
      type: QuestionType.DROPDOWN,
      order: 10,
      optionsSource: "brand:VOIP",
    },
    {
      section: SurveySection.VOIP,
      key: "voip_handset_devices",
      label: "Existing IP Handsets / VOIP Devices Inventory",
      type: QuestionType.DEVICE_LIST,
      order: 11,
      options: { hasIp: true } as any,
    },
    {
      section: SurveySection.VOIP,
      key: "voip_pain_points",
      label: "Main telephony pain points / requirements",
      type: QuestionType.TEXT,
      order: 12,
    },

    // ── HARDWARE_NETWORK: Δικτυακή υποδομή (οπτικές ίνες, δομημένη καλωδίωση, rack, patch panels) ──
    { section: SurveySection.HARDWARE_NETWORK, key: "net_cabling_category", label: "Κατηγορία δομημένης καλωδίωσης", type: QuestionType.DROPDOWN, order: 30, options: ["Cat5e", "Cat6", "Cat6A", "Cat7", "Cat8", "Μικτή"] },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_outlets_count", label: "Αριθμός πριζών δικτύου (outlets / drops)", type: QuestionType.NUMBER, order: 31 },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_fiber_present", label: "Υπάρχει υποδομή οπτικών ινών;", type: QuestionType.BOOLEAN, order: 32 },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_fiber_type", label: "Τύπος οπτικής ίνας", type: QuestionType.DROPDOWN, order: 33, options: ["OM3 (multimode)", "OM4 (multimode)", "OM5 (multimode)", "OS2 (singlemode)", "Μικτή"] },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_fiber_strands", label: "Αριθμός οπτικών ινών (strands) στο backbone", type: QuestionType.NUMBER, order: 34 },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_rack_count", label: "Αριθμός racks / καμπινών", type: QuestionType.NUMBER, order: 35 },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_rack_size", label: "Μέγεθος rack (U)", type: QuestionType.DROPDOWN, order: 36, options: ["6U", "9U", "12U", "18U", "24U", "42U", "Μικτό"] },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_patch_panels", label: "Αριθμός patch panels", type: QuestionType.NUMBER, order: 37 },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_patch_ports", label: "Σύνολο θυρών patch panel", type: QuestionType.NUMBER, order: 38 },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_cable_mgmt", label: "Οργάνωση καλωδίων (cable management)", type: QuestionType.DROPDOWN, order: 39, options: ["Οργανωμένη με σήμανση", "Μερικώς οργανωμένη", "Χωρίς οργάνωση"] },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_labeling", label: "Πρότυπο σήμανσης καλωδίων (π.χ. TIA-606);", type: QuestionType.BOOLEAN, order: 40 },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_comms_room", label: "Αποκλειστικό comms room / server room;", type: QuestionType.BOOLEAN, order: 41 },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_cooling", label: "Ψύξη / κλιματισμός χώρου rack;", type: QuestionType.BOOLEAN, order: 42 },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_poe", label: "Τροφοδοσία PoE για συσκευές", type: QuestionType.MULTI_SELECT, order: 43, options: ["Access Points", "IP Cameras", "VoIP τηλέφωνα", "Καμία"] },
    { section: SurveySection.HARDWARE_NETWORK, key: "net_certification", label: "Πιστοποίηση καλωδίωσης (Fluke test) διαθέσιμη;", type: QuestionType.BOOLEAN, order: 44 },

    // ── COMPLIANCE: NIS2 audit ─────────────────────────────────────────────────
    { section: SurveySection.COMPLIANCE, key: "nis2_applicable", label: "Υπαγωγή στην Οδηγία NIS2", type: QuestionType.DROPDOWN, order: 1, options: ["Βασική οντότητα (Essential)", "Σημαντική οντότητα (Important)", "Εκτός πεδίου", "Δεν έχει αξιολογηθεί"] },
    { section: SurveySection.COMPLIANCE, key: "nis2_sector", label: "Τομέας δραστηριότητας (NIS2 Annex I/II)", type: QuestionType.DROPDOWN, order: 2, options: ["Ενέργεια", "Μεταφορές", "Τραπεζικά", "Υγεία", "Πόσιμο νερό", "Ψηφιακή υποδομή", "Δημόσια διοίκηση", "Ταχυδρομικά", "Διαχείριση αποβλήτων", "Τρόφιμα", "Μεταποίηση/Παραγωγή", "Άλλο"] },
    { section: SurveySection.COMPLIANCE, key: "nis2_governance", label: "Ορισμένη διοικητική ευθύνη για κυβερνοασφάλεια;", type: QuestionType.BOOLEAN, order: 3 },
    { section: SurveySection.COMPLIANCE, key: "nis2_risk_mgmt", label: "Τεκμηριωμένη πολιτική διαχείρισης κινδύνων;", type: QuestionType.BOOLEAN, order: 4 },
    { section: SurveySection.COMPLIANCE, key: "nis2_incident", label: "Διαδικασία διαχείρισης & αναφοράς περιστατικών (24h/72h);", type: QuestionType.BOOLEAN, order: 5 },
    { section: SurveySection.COMPLIANCE, key: "nis2_bcp", label: "Σχέδιο επιχειρησιακής συνέχειας & ανάκαμψης (BCP/DRP);", type: QuestionType.BOOLEAN, order: 6 },
    { section: SurveySection.COMPLIANCE, key: "nis2_backup", label: "Τακτικά backups με δοκιμές επαναφοράς;", type: QuestionType.BOOLEAN, order: 7 },
    { section: SurveySection.COMPLIANCE, key: "nis2_supply_chain", label: "Αξιολόγηση ασφάλειας προμηθευτών / τρίτων;", type: QuestionType.BOOLEAN, order: 8 },
    { section: SurveySection.COMPLIANCE, key: "nis2_mfa", label: "Πολυπαραγοντική ταυτοποίηση (MFA) σε κρίσιμα συστήματα;", type: QuestionType.BOOLEAN, order: 9 },
    { section: SurveySection.COMPLIANCE, key: "nis2_encryption", label: "Κρυπτογράφηση δεδομένων", type: QuestionType.MULTI_SELECT, order: 10, options: ["At-rest", "In-transit", "Κινητές συσκευές", "Email", "Καμία"] },
    { section: SurveySection.COMPLIANCE, key: "nis2_vuln_mgmt", label: "Διαχείριση ευπαθειών & patching", type: QuestionType.DROPDOWN, order: 11, options: ["Αυτοματοποιημένο", "Χειροκίνητο περιοδικό", "Ad-hoc", "Καμία διαδικασία"] },
    { section: SurveySection.COMPLIANCE, key: "nis2_training", label: "Εκπαίδευση προσωπικού σε θέματα ασφάλειας;", type: QuestionType.BOOLEAN, order: 12 },
    { section: SurveySection.COMPLIANCE, key: "nis2_access_control", label: "Πολιτική ελέγχου πρόσβασης (least privilege);", type: QuestionType.BOOLEAN, order: 13 },
    { section: SurveySection.COMPLIANCE, key: "nis2_notes", label: "Παρατηρήσεις / κενά συμμόρφωσης NIS2", type: QuestionType.TEXT, order: 14 },

    // ── COMPLIANCE: ISO/IEC 27001 audit ────────────────────────────────────────
    { section: SurveySection.COMPLIANCE, key: "iso27001_status", label: "Τρέχουσα κατάσταση ISO/IEC 27001", type: QuestionType.DROPDOWN, order: 20, options: ["Πιστοποιημένη", "Σε εξέλιξη (implementation)", "Σχεδιασμός", "Καμία"] },
    { section: SurveySection.COMPLIANCE, key: "iso27001_isms_scope", label: "Ορισμένο πεδίο εφαρμογής ISMS;", type: QuestionType.BOOLEAN, order: 21 },
    { section: SurveySection.COMPLIANCE, key: "iso27001_soa", label: "Δήλωση Εφαρμοσιμότητας (Statement of Applicability);", type: QuestionType.BOOLEAN, order: 22 },
    { section: SurveySection.COMPLIANCE, key: "iso27001_risk_assessment", label: "Μεθοδολογία εκτίμησης & αντιμετώπισης κινδύνων;", type: QuestionType.BOOLEAN, order: 23 },
    { section: SurveySection.COMPLIANCE, key: "iso27001_a5_policies", label: "A.5 Πολιτικές ασφάλειας πληροφοριών τεκμηριωμένες;", type: QuestionType.BOOLEAN, order: 24 },
    { section: SurveySection.COMPLIANCE, key: "iso27001_a6_people", label: "A.6 Έλεγχοι ανθρώπινου παράγοντα (NDA, screening, onboarding);", type: QuestionType.BOOLEAN, order: 25 },
    { section: SurveySection.COMPLIANCE, key: "iso27001_a7_physical", label: "A.7 Φυσική ασφάλεια (access control, server room);", type: QuestionType.BOOLEAN, order: 26 },
    { section: SurveySection.COMPLIANCE, key: "iso27001_a8_tech", label: "A.8 Τεχνολογικοί έλεγχοι σε ισχύ", type: QuestionType.MULTI_SELECT, order: 27, options: ["Logging / monitoring", "Anti-malware", "Backup", "Network segmentation", "Κρυπτογράφηση", "Change management"] },
    { section: SurveySection.COMPLIANCE, key: "iso27001_internal_audit", label: "Διενεργούνται εσωτερικοί έλεγχοι;", type: QuestionType.BOOLEAN, order: 28 },
    { section: SurveySection.COMPLIANCE, key: "iso27001_mgmt_review", label: "Ανασκόπηση από τη διοίκηση (management review);", type: QuestionType.BOOLEAN, order: 29 },
    { section: SurveySection.COMPLIANCE, key: "iso27001_incident_mgmt", label: "Τεκμηριωμένη διαχείριση συμβάντων ασφάλειας;", type: QuestionType.BOOLEAN, order: 30 },
    { section: SurveySection.COMPLIANCE, key: "iso27001_notes", label: "Παρατηρήσεις / ευρήματα ISO 27001", type: QuestionType.TEXT, order: 31 },
  ]

  for (const q of surveyQuestions) {
    const isActive = (q as any).isActive !== undefined ? (q as any).isActive : true
    await db.surveyQuestion.upsert({
      where: { key: q.key },
      update: {
        label: q.label,
        section: q.section,
        type: q.type,
        order: q.order,
        optionsSource: q.optionsSource ?? null,
        options: q.options ?? Prisma.JsonNull,
        isActive,
      },
      create: {
        section: q.section,
        key: q.key,
        label: q.label,
        type: q.type,
        order: q.order,
        optionsSource: q.optionsSource ?? null,
        options: q.options ?? Prisma.JsonNull,
        isActive,
      },
    })
  }
  console.log(`✓ ${surveyQuestions.length} survey questions seeded`)

  // ─── Greek customers (realistic sample data) ─────────────────────────────────

  type ContactSeed = { name: string; position?: string; email?: string; phone?: string; mobile?: string }
  type CustomerSeed = {
    code: string; name: string; afm: string; address: string; zip: string; city: string
    district?: string; phone01: string; email: string; webpage?: string; isprosp?: number
    contacts: ContactSeed[]
  }

  const customers: CustomerSeed[] = [
    { code: "C-1001", name: "Αφοί Παπαδόπουλοι ΑΒΕΕ", afm: "094123456", address: "Βιομηχανική Περιοχή Σίνδου, ΟΤ 24", zip: "57400", city: "Θεσσαλονίκη", district: "Δέλτα", phone01: "+30 2310 555210", email: "info@papadopoulos-abee.gr", webpage: "https://papadopoulos-abee.gr",
      contacts: [{ name: "Γεώργιος Παπαδόπουλος", position: "Διευθύνων Σύμβουλος", email: "g.papadopoulos@papadopoulos-abee.gr", mobile: "+30 6944 112233" }, { name: "Σοφία Καραγιάννη", position: "Υπεύθυνη Μηχανογράφησης", email: "it@papadopoulos-abee.gr", phone: "+30 2310 555215" }] },
    { code: "C-1002", name: "Κρητικά Σούπερ Μάρκετ ΑΕ", afm: "998877665", address: "Λεωφ. Κνωσού 142", zip: "71409", city: "Ηράκλειο", district: "Κρήτη", phone01: "+30 2810 334120", email: "info@kritika-sm.gr", webpage: "https://kritika-sm.gr",
      contacts: [{ name: "Μαρία Βασιλάκη", position: "IT Manager", email: "it@kritika-sm.gr", mobile: "+30 6972 445566" }] },
    { code: "C-1003", name: "Ναυτιλιακή Αιγαίου ΕΠΕ", afm: "091555333", address: "Ακτή Μιαούλη 85", zip: "18538", city: "Πειραιάς", district: "Αττική", phone01: "+30 210 4293100", email: "ops@aegeanmaritime.gr",
      contacts: [{ name: "Νικόλαος Ρούσσος", position: "Operations Manager", email: "n.roussos@aegeanmaritime.gr", mobile: "+30 6945 778899" }] },
    { code: "C-1004", name: "Τεχνική Δομική Ο.Ε.", afm: "082446170", address: "Λεωφ. Μεσογείων 211", zip: "11525", city: "Αθήνα", district: "Αττική", phone01: "+30 210 6512340", email: "info@domiki-techniki.gr",
      contacts: [{ name: "Δημήτρης Αντωνίου", position: "Τεχνικός Διευθυντής", email: "d.antoniou@domiki-techniki.gr", mobile: "+30 6977 334411" }] },
    { code: "C-1005", name: "MediHealth Κλινική ΑΕ", afm: "997654321", address: "Λεωφ. Κηφισίας 56", zip: "15125", city: "Μαρούσι", district: "Αττική", phone01: "+30 210 6180000", email: "info@medihealth.gr", webpage: "https://medihealth.gr",
      contacts: [{ name: "Ελένη Γεωργίου", position: "CIO", email: "cio@medihealth.gr", mobile: "+30 6988 556677" }, { name: "Ιωάννης Δημητρίου", position: "DPO", email: "dpo@medihealth.gr" }] },
    { code: "C-1006", name: "Ξενοδοχεία Αιγαίου Σαντορίνης ΑΕ", afm: "095332211", address: "Φηρά", zip: "84700", city: "Σαντορίνη", district: "Κυκλάδες", phone01: "+30 22860 25400", email: "manager@santorini-hotels.gr",
      contacts: [{ name: "Αντώνης Μαυρομάτης", position: "General Manager", email: "gm@santorini-hotels.gr", mobile: "+30 6932 221100" }] },
    { code: "C-1007", name: "Logistics Express ΑΕ", afm: "800123450", address: "Θέση Λάκκοι", zip: "19300", city: "Ασπρόπυργος", district: "Αττική", phone01: "+30 210 5590900", email: "it@logexpress.gr", webpage: "https://logexpress.gr",
      contacts: [{ name: "Κωνσταντίνος Δήμου", position: "IT & Networks", email: "k.dimou@logexpress.gr", mobile: "+30 6955 667788" }] },
    { code: "C-1008", name: "Αγροτικός Συνεταιρισμός Πελοποννήσου", afm: "090998877", address: "Εθνικής Αντιστάσεως 24", zip: "22100", city: "Τρίπολη", district: "Αρκαδία", phone01: "+30 2710 230500", email: "info@agropeloponnisos.gr", isprosp: 1,
      contacts: [{ name: "Παναγιώτης Σταθόπουλος", position: "Πρόεδρος", email: "president@agropeloponnisos.gr", mobile: "+30 6971 889900" }] },
    { code: "C-1009", name: "Γεωργίου & Συνεργάτες Δικηγορική", afm: "078334512", address: "Σκουφά 52", zip: "10672", city: "Αθήνα", district: "Αττική", phone01: "+30 210 3640120", email: "office@georgioulaw.gr",
      contacts: [{ name: "Αικατερίνη Γεωργίου", position: "Managing Partner", email: "k.georgiou@georgioulaw.gr", mobile: "+30 6900 102030" }] },
    { code: "C-1010", name: "EduTech Συστήματα ΕΠΕ", afm: "099445566", address: "Κορίνθου 210", zip: "26223", city: "Πάτρα", district: "Αχαΐα", phone01: "+30 2610 270800", email: "support@edutech.gr", webpage: "https://edutech.gr", isprosp: 1,
      contacts: [{ name: "Βασίλης Παπανικολάου", position: "CTO", email: "cto@edutech.gr", mobile: "+30 6946 304050" }] },
  ]

  const customerIdByCode: Record<string, number> = {}
  for (const c of customers) {
    const existing = await db.customer.findFirst({ where: { afm: c.afm } })
    if (existing) {
      customerIdByCode[c.code] = existing.id
      continue
    }
    const created = await db.customer.create({
      data: {
        code: c.code, name: c.name, afm: c.afm, address: c.address, zip: c.zip, city: c.city,
        district: c.district ?? null, phone01: c.phone01, email: c.email, webpage: c.webpage ?? null,
        isprosp: c.isprosp ?? 0, country: 1000, consent: true, insdate: new Date(), upddate: new Date(),
        contacts: { create: c.contacts.map((ct) => ({ name: ct.name, position: ct.position ?? null, email: ct.email ?? null, phone: ct.phone ?? null, mobile: ct.mobile ?? null })) },
      },
    })
    customerIdByCode[c.code] = created.id
  }
  console.log(`✓ ${customers.length} Greek customers seeded`)

  // ─── Site surveys (incl. NIS2 / ISO 27001 compliance audits with answers) ────

  // Map COMPLIANCE + network question keys → ids for seeding demo answers.
  const qRows = await db.surveyQuestion.findMany({ select: { id: true, key: true } })
  const qIdByKey: Record<string, number> = Object.fromEntries(qRows.map((q) => [q.key, q.id]))

  async function seedSurvey(opts: {
    name: string; customerCode: string; sections: string[]; status: string
    type?: string; answers?: Record<string, string>
  }) {
    const customerId = customerIdByCode[opts.customerCode]
    if (!customerId) return
    const existing = await db.siteSurvey.findFirst({ where: { name: opts.name, customerId } })
    if (existing) return
    const survey = await db.siteSurvey.create({
      data: {
        name: opts.name, customerId, surveyorId: user.id,
        date: new Date(), status: opts.status, type: opts.type ?? "SURVEY",
        sections: opts.sections, branchIds: [],
      },
    })
    if (opts.answers) {
      for (const [key, value] of Object.entries(opts.answers)) {
        const questionId = qIdByKey[key]
        if (!questionId) continue
        await db.surveyResult.create({ data: { surveyId: survey.id, questionId, answerValue: value } })
      }
    }
  }

  // NIS2 + ISO 27001 compliance audit with demo answers (so scoring is visible).
  await seedSurvey({
    name: "Audit Συμμόρφωσης NIS2 & ISO 27001 — 2026",
    customerCode: "C-1005", sections: ["compliance"], status: "IN_PROGRESS", type: "SURVEY",
    answers: {
      // NIS2 (~ good)
      nis2_applicable: "Σημαντική οντότητα (Important)",
      nis2_sector: "Υγεία",
      nis2_governance: "true", nis2_risk_mgmt: "true", nis2_incident: "true",
      nis2_bcp: "false", nis2_backup: "true", nis2_supply_chain: "false",
      nis2_mfa: "true", nis2_training: "true", nis2_access_control: "true",
      nis2_encryption: JSON.stringify(["At-rest", "In-transit", "Email"]),
      nis2_vuln_mgmt: "Χειροκίνητο περιοδικό",
      // ISO 27001 (~ partial)
      iso27001_status: "Σε εξέλιξη (implementation)",
      iso27001_isms_scope: "true", iso27001_soa: "false", iso27001_risk_assessment: "true",
      iso27001_a5_policies: "true", iso27001_a6_people: "false", iso27001_a7_physical: "true",
      iso27001_a8_tech: JSON.stringify(["Logging / monitoring", "Anti-malware", "Backup"]),
      iso27001_internal_audit: "false", iso27001_mgmt_review: "false", iso27001_incident_mgmt: "true",
    },
  })

  // Network-infrastructure survey (fiber / structured cabling / rack / patch panels).
  await seedSurvey({
    name: "Αποτύπωση Δικτυακής Υποδομής — Data Center",
    customerCode: "C-1007", sections: ["hardware_network"], status: "SCHEDULED", type: "SURVEY",
    answers: {
      net_cabling_category: "Cat6A", net_outlets_count: "320", net_fiber_present: "true",
      net_fiber_type: "OS2 (singlemode)", net_fiber_strands: "24", net_rack_count: "4",
      net_rack_size: "42U", net_patch_panels: "8", net_patch_ports: "384",
      net_cable_mgmt: "Οργανωμένη με σήμανση", net_labeling: "true", net_comms_room: "true",
      net_cooling: "true", net_poe: JSON.stringify(["Access Points", "IP Cameras", "VoIP τηλέφωνα"]),
      net_certification: "true",
    },
  })

  await seedSurvey({ name: "Site Survey Καταστήματος — Δομημένη Καλωδίωση", customerCode: "C-1002", sections: ["hardware_network", "voip"], status: "COMPLETED" })
  await seedSurvey({ name: "Μελέτη Αναβάθμισης Wi-Fi & Switching", customerCode: "C-1001", sections: ["hardware_network"], status: "DRAFT" })
  await seedSurvey({ name: "Audit NIS2 — Προκαταρκτικός Έλεγχος", customerCode: "C-1003", sections: ["compliance"], status: "DRAFT" })
  await seedSurvey({ name: "Αποτύπωση IT & Ασφάλειας Ξενοδοχείου", customerCode: "C-1006", sections: ["hardware_network", "software", "compliance"], status: "SCHEDULED" })
  console.log(`✓ Site surveys seeded (incl. NIS2/ISO audit + network-infra)`)

  // ─── Demo data for all modules on a few customers (so the UI shows full rows) ──
  // Branches + KAD + PROJECT-type records (with answers, requirements & a proposal),
  // so the Έργα page and the customer expand-row tabs are populated.

  // Branches (TrdBranch) — guarded by customer + code.
  const demoBranches: { customerCode: string; code: string; name: string; address: string; zip: string; areas: string; phone1: string; email: string }[] = [
    { customerCode: "C-1001", code: "ΥΠΟΚ-1", name: "Αποθήκη Διανομής Αττικής", address: "Θέση Κύριλλος, Ασπρόπυργος", zip: "19300", areas: "Αττική", phone1: "+30 210 5590120", email: "warehouse-att@papadopoulos-abee.gr" },
    { customerCode: "C-1002", code: "ΚΑΤ-ΗΡΑ", name: "Κατάστημα Ηρακλείου Κέντρο", address: "Λεωφ. Δικαιοσύνης 12", zip: "71201", areas: "Κρήτη", phone1: "+30 2810 221900", email: "irakleio-kentro@kritika-sm.gr" },
    { customerCode: "C-1002", code: "ΚΑΤ-ΧΑΝ", name: "Κατάστημα Χανίων", address: "Λεωφ. Κ. Καραμανλή 40", zip: "73100", areas: "Κρήτη", phone1: "+30 28210 55300", email: "chania@kritika-sm.gr" },
    { customerCode: "C-1005", code: "ΠΑΡ-ΓΛΥ", name: "Παράρτημα Γλυφάδας", address: "Λεωφ. Βουλιαγμένης 112", zip: "16674", areas: "Αττική", phone1: "+30 210 8940000", email: "glyfada@medihealth.gr" },
    { customerCode: "C-1007", code: "HUB-ΘΕΣ", name: "Hub Θεσσαλονίκης", address: "6ο χλμ Θεσσαλονίκης-Ωραιοκάστρου", zip: "56429", areas: "Θεσσαλονίκη", phone1: "+30 2310 770400", email: "thes-hub@logexpress.gr" },
  ]
  for (const b of demoBranches) {
    const customerId = customerIdByCode[b.customerCode]
    if (!customerId) continue
    const existing = await db.trdBranch.findFirst({ where: { customerId, code: b.code } })
    if (existing) continue
    await db.trdBranch.create({ data: { customerId, code: b.code, name: b.name, address: b.address, zip: b.zip, areas: b.areas, phone1: b.phone1, email: b.email, country: 1000 } })
  }
  console.log(`✓ ${demoBranches.length} customer branches seeded`)

  // KAD (CompanyKad) — unique [customerId, kadCode].
  const demoKads: { customerCode: string; kadCode: string; kadDescription: string; kadType: string }[] = [
    { customerCode: "C-1001", kadCode: "25.11", kadDescription: "Κατασκευή μεταλλικών σκελετών και μερών μεταλλικών σκελετών", kadType: "1" },
    { customerCode: "C-1001", kadCode: "46.74", kadDescription: "Χονδρικό εμπόριο σιδηρικών, υδραυλικών ειδών και εξοπλισμού", kadType: "2" },
    { customerCode: "C-1002", kadCode: "47.11", kadDescription: "Λιανικό εμπόριο σε μη εξειδικευμένα καταστήματα τροφίμων", kadType: "1" },
    { customerCode: "C-1002", kadCode: "47.91", kadDescription: "Λιανικό εμπόριο μέσω αλληλογραφίας ή διαδικτύου", kadType: "2" },
    { customerCode: "C-1005", kadCode: "86.10", kadDescription: "Νοσοκομειακές δραστηριότητες", kadType: "1" },
    { customerCode: "C-1005", kadCode: "86.22", kadDescription: "Δραστηριότητες άσκησης ειδικών ιατρικών επαγγελμάτων", kadType: "2" },
    { customerCode: "C-1007", kadCode: "52.10", kadDescription: "Αποθήκευση", kadType: "1" },
    { customerCode: "C-1007", kadCode: "53.20", kadDescription: "Άλλες ταχυδρομικές και ταχυμεταφορικές δραστηριότητες", kadType: "2" },
  ]
  for (const k of demoKads) {
    const customerId = customerIdByCode[k.customerCode]
    if (!customerId) continue
    await db.companyKad.upsert({
      where: { customerId_kadCode: { customerId, kadCode: k.kadCode } },
      update: { kadDescription: k.kadDescription, kadType: k.kadType },
      create: { customerId, kadCode: k.kadCode, kadDescription: k.kadDescription, kadType: k.kadType },
    })
  }
  console.log(`✓ ${demoKads.length} customer KADs seeded`)

  // PROJECT-type records: survey answers + requirements + a proposal with responses.
  async function seedProject(opts: {
    name: string; customerCode: string; description: string; sections: string[]; status: string
    answers?: Record<string, string>
    requirements: { section: SurveySection; source: "CUSTOMER" | "COMPANY"; title: string; description?: string }[]
    proposal: { title: string; status: string; description?: string; responses?: Record<string, string> } // responses keyed by requirement title
  }) {
    const customerId = customerIdByCode[opts.customerCode]
    if (!customerId) return
    const existing = await db.siteSurvey.findFirst({ where: { name: opts.name, customerId, type: "PROJECT" } })
    if (existing) return
    const project = await db.siteSurvey.create({
      data: {
        name: opts.name, description: opts.description, customerId, surveyorId: user.id,
        date: new Date(), status: opts.status, type: "PROJECT",
        sections: opts.sections, branchIds: [],
      },
    })
    if (opts.answers) {
      for (const [key, value] of Object.entries(opts.answers)) {
        const questionId = qIdByKey[key]
        if (!questionId) continue
        await db.surveyResult.create({ data: { surveyId: project.id, questionId, answerValue: value } })
      }
    }
    const reqByTitle: Record<string, number> = {}
    for (const r of opts.requirements) {
      const req = await db.clientRequirement.create({
        data: { surveyId: project.id, section: r.section, source: r.source, title: r.title, description: r.description ?? null },
      })
      reqByTitle[r.title] = req.id
    }
    const proposal = await db.surveyProposal.create({
      data: { surveyId: project.id, title: opts.proposal.title, status: opts.proposal.status, description: opts.proposal.description ?? null },
    })
    for (const [reqTitle, response] of Object.entries(opts.proposal.responses ?? {})) {
      const requirementId = reqByTitle[reqTitle]
      if (!requirementId) continue
      await db.proposalRequirementResponse.create({ data: { proposalId: proposal.id, requirementId, response } })
    }
  }

  await seedProject({
    name: "Ψηφιακός Μετασχηματισμός Εργοστασίου",
    customerCode: "C-1001",
    description: "Ολοκληρωμένο έργο αναβάθμισης ERP, δικτύου, IoT παραγωγής και τηλεφωνίας στη μονάδα Σίνδου.",
    sections: ["software", "hardware_network", "iot_ai", "voip"], status: "IN_PROGRESS",
    answers: {
      erp_users_count: "45", einvoicing_active: "true", sw_mydata_sync: "Semi-Manual",
      workstation_count: "60", hw_internet_failover: "false", net_cabling_category: "Cat6",
      iot_milesight_range: "8000", voip_handset_count: "35", voip_current_system: "Legacy PBX (Analog/ISDN)",
    },
    requirements: [
      { section: SurveySection.SOFTWARE, source: "CUSTOMER", title: "Αυτοματοποίηση myDATA", description: "Πλήρης αυτόματη διασύνδεση τιμολόγησης με ΑΑΔΕ χωρίς χειροκίνητα βήματα." },
      { section: SurveySection.HARDWARE_NETWORK, source: "COMPANY", title: "Εφεδρική σύνδεση ISP", description: "Δεύτερη γραμμή internet με αυτόματο failover για τη γραμμή παραγωγής." },
      { section: SurveySection.IOT_AI, source: "CUSTOMER", title: "Παρακολούθηση θερμοκρασίας αποθήκης", description: "Αισθητήρες LoRaWAN με ειδοποιήσεις υπέρβασης ορίων." },
      { section: SurveySection.VOIP, source: "COMPANY", title: "Μετάβαση σε IP τηλεφωνία", description: "Αντικατάσταση αναλογικού PBX με cloud VoIP και 35 συσκευές." },
    ],
    proposal: {
      title: "Πρόταση Ψηφιακού Μετασχηματισμού — Φάση Α", status: "SENT",
      description: "Προτεινόμενη λύση σε 3 φάσεις με χρονοδιάγραμμα 6 μηνών.",
      responses: {
        "Αυτοματοποίηση myDATA": "Ενεργοποίηση e-Invoicing module με πάροχο, εκτιμώμενη εξοικονόμηση 12 ωρών/μήνα.",
        "Μετάβαση σε IP τηλεφωνία": "Yealink T43U × 35 + cloud PBX, με διατήρηση των υφιστάμενων αριθμών (LNP).",
      },
    },
  })

  await seedProject({
    name: "Αναβάθμιση Καταστημάτων & E-shop",
    customerCode: "C-1002",
    description: "Ενοποίηση ERP–e-shop, αναβάθμιση δικτύου καταστημάτων και νέα πλατφόρμα παραγγελιών.",
    sections: ["software", "web_ecommerce", "hardware_network"], status: "SCHEDULED",
    answers: {
      ecommerce_active: "true", ecommerce_erp_sync: "false", web_page_speed: "> 5s (Poor)",
      web_erp_integration: "Manual Update", erp_users_count: "28", workstation_count: "40",
      hw_wifi_security: "Shared WPA2 Key",
    },
    requirements: [
      { section: SurveySection.WEB_ECOMMERCE, source: "CUSTOMER", title: "Σύνδεση e-shop με ERP", description: "Αυτόματος συγχρονισμός αποθέματος και τιμών σε πραγματικό χρόνο." },
      { section: SurveySection.WEB_ECOMMERCE, source: "CUSTOMER", title: "Βελτίωση ταχύτητας site", description: "Χρόνος φόρτωσης σε κινητά κάτω από 2 δευτερόλεπτα." },
      { section: SurveySection.HARDWARE_NETWORK, source: "COMPANY", title: "Ενιαίο Wi-Fi καταστημάτων", description: "WPA3 Enterprise με κεντρική διαχείριση σε όλα τα σημεία." },
      { section: SurveySection.SOFTWARE, source: "COMPANY", title: "POS αναβάθμιση", description: "Ενοποίηση ταμειακών με το ERP και ηλεκτρονική τιμολόγηση." },
    ],
    proposal: {
      title: "Πρόταση Omnichannel Retail", status: "DRAFT",
      description: "Ενοποίηση φυσικών καταστημάτων και ηλεκτρονικού καταστήματος.",
      responses: {
        "Σύνδεση e-shop με ERP": "Middleware συγχρονισμού με WooCommerce REST, κάθε 5 λεπτά.",
      },
    },
  })

  await seedProject({
    name: "Υποδομή & Συμμόρφωση Κλινικής",
    customerCode: "C-1005",
    description: "Αναβάθμιση δικτύου, VoIP και πλήρης συμμόρφωση NIS2 / ISO 27001 για την κλινική.",
    sections: ["hardware_network", "compliance", "software", "voip"], status: "IN_PROGRESS",
    answers: {
      nis2_applicable: "Σημαντική οντότητα (Important)", nis2_mfa: "true", nis2_backup: "true",
      nis2_bcp: "false", iso27001_status: "Σε εξέλιξη (implementation)",
      hw_backup_retention: "3-2-1 Rule (Local+Offsite+Cloud)", voip_handset_count: "80",
    },
    requirements: [
      { section: SurveySection.COMPLIANCE, source: "COMPANY", title: "Σχέδιο επιχειρησιακής συνέχειας (BCP)", description: "Τεκμηριωμένο BCP/DRP με ετήσιες δοκιμές επαναφοράς." },
      { section: SurveySection.COMPLIANCE, source: "CUSTOMER", title: "Κρυπτογράφηση ιατρικών δεδομένων", description: "At-rest και in-transit για όλα τα συστήματα ασθενών." },
      { section: SurveySection.HARDWARE_NETWORK, source: "COMPANY", title: "Διαχωρισμός δικτύου (VLAN)", description: "Απομόνωση ιατρικών συσκευών από το δίκτυο επισκεπτών." },
      { section: SurveySection.VOIP, source: "CUSTOMER", title: "Τηλεφωνικό κέντρο ραντεβού", description: "Ουρές αναμονής και IVR για το τμήμα ραντεβού." },
    ],
    proposal: {
      title: "Πρόταση Συμμόρφωσης & Υποδομής", status: "ACCEPTED",
      description: "Οδικός χάρτης συμμόρφωσης 9 μηνών με ορόσημα ελέγχου.",
      responses: {
        "Σχέδιο επιχειρησιακής συνέχειας (BCP)": "Σύνταξη BCP/DRP, ορισμός RTO/RPO και 2 ασκήσεις επαναφοράς/έτος.",
        "Διαχωρισμός δικτύου (VLAN)": "Σχεδιασμός 5 VLAN με firewall rules και NAC για ιατρικές συσκευές.",
      },
    },
  })

  await seedProject({
    name: "Smart Warehouse & Δίκτυο",
    customerCode: "C-1007",
    description: "Έξυπνη αποθήκη με AI people counting, LoRaWAN αισθητήρες και αναβάθμιση δικτυακής υποδομής.",
    sections: ["hardware_network", "iot_ai", "software"], status: "DRAFT",
    answers: {
      net_cabling_category: "Cat6A", net_fiber_present: "true", net_rack_count: "4",
      iot_milesight_range: "15000", workstation_count: "25", erp_users_count: "18",
    },
    requirements: [
      { section: SurveySection.IOT_AI, source: "CUSTOMER", title: "AI μέτρηση ροής εργαζομένων", description: "ToF αισθητήρες VS133 σε σημεία διακίνησης με ανώνυμα δεδομένα." },
      { section: SurveySection.HARDWARE_NETWORK, source: "COMPANY", title: "Backbone οπτικών ινών", description: "OS2 singlemode σύνδεση μεταξύ αποθηκών και data room." },
      { section: SurveySection.IOT_AI, source: "CUSTOMER", title: "Παρακολούθηση ψυκτικών θαλάμων", description: "Αισθητήρες θερμοκρασίας με ειδοποιήσεις SMS/email." },
      { section: SurveySection.SOFTWARE, source: "COMPANY", title: "WMS διασύνδεση", description: "Σύνδεση του WMS με τους IoT αισθητήρες για real-time εικόνα αποθέματος." },
    ],
    proposal: {
      title: "Πρόταση Έξυπνης Αποθήκης", status: "SENT",
      description: "Υλοποίηση σε 2 φάσεις: δικτυακή υποδομή και IoT/AI layer.",
      responses: {
        "AI μέτρηση ροής εργαζομένων": "Milesight VS133 × 6 με dashboard heatmap και ωριαίες αναφορές.",
        "Backbone οπτικών ινών": "24 strands OS2 με πιστοποίηση Fluke και τεκμηρίωση.",
      },
    },
  })
  console.log(`✓ 4 demo PROJECT records seeded (answers + requirements + proposals)`)

  // ─── Default RolePermission rows (only if table empty) ───────────────────────
  const permCount = await db.rolePermission.count()
  if (permCount === 0) {
    for (const role of ["OPERATOR", "VIEWER"] as const) {
      for (const resource of RESOURCE_KEYS) {
        const p = builtinPerm(role, resource)
        await db.rolePermission.create({
          data: { role, resource, ...p },
        })
      }
    }
    console.log("✓ RolePermission defaults seeded for OPERATOR + VIEWER")
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
