import type { Metadata } from "next";
import { BUSINESS } from "@/config/business";
import type { Course, FAQItem, Product, ServiceOffering } from "@/types";

export function buildPageMetadata(params: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}): Metadata {
  const url = `${BUSINESS.siteUrl}${params.path}`;
  return {
    title: params.title,
    description: params.description,
    keywords: params.keywords,
    alternates: { canonical: url },
    openGraph: {
      title: params.title,
      description: params.description,
      url,
      siteName: BUSINESS.parentBrand,
      locale: "en_IN",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: params.title,
      description: params.description,
    },
  };
}

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: BUSINESS.parentBrand,
    legalName: BUSINESS.registeredLine,
    url: BUSINESS.siteUrl,
    email: BUSINESS.email,
    telephone: BUSINESS.phone,
    founder: {
      "@type": "Person",
      name: BUSINESS.founder,
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: `${BUSINESS.address.line1}, ${BUSINESS.address.line2}`,
      addressLocality: BUSINESS.address.city,
      addressRegion: BUSINESS.address.state,
      postalCode: BUSINESS.address.postalCode,
      addressCountry: "IN",
    },
    areaServed: ["Thane", "Navi Mumbai", "Mumbai", "Panvel", "India"],
    identifier: [
      {
        "@type": "PropertyValue",
        name: "Udyam MSME Registration",
        value: BUSINESS.registrations.udyam,
      },
      {
        "@type": "PropertyValue",
        name: "Maharashtra Shops & Establishments",
        value: BUSINESS.registrations.gumasta,
      },
    ],
  };
}

export function buildEducationalOrgJsonLd(courses: Course[]) {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: BUSINESS.entities.institute,
    parentOrganization: { "@type": "Organization", name: BUSINESS.parentBrand },
    url: `${BUSINESS.siteUrl}/institute`,
    telephone: BUSINESS.phone,
    email: BUSINESS.email,
    founder: { "@type": "Person", name: BUSINESS.founder },
    address: {
      "@type": "PostalAddress",
      streetAddress: `${BUSINESS.address.line1}, ${BUSINESS.address.line2}`,
      addressLocality: BUSINESS.address.city,
      addressRegion: BUSINESS.address.state,
      postalCode: BUSINESS.address.postalCode,
      addressCountry: "IN",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: BUSINESS.address.geo.latitude,
      longitude: BUSINESS.address.geo.longitude,
    },
    hasCourse: courses.map((course) => ({
      "@type": "Course",
      name: course.title,
      description: course.description,
      provider: {
        "@type": "EducationalOrganization",
        name: BUSINESS.entities.institute,
        sameAs: `${BUSINESS.siteUrl}/institute`,
      },
      hasCourseInstance: {
        "@type": "CourseInstance",
        courseMode: "blended",
        courseWorkload: course.totalHours,
      },
      offers: {
        "@type": "Offer",
        price: course.standardFee,
        priceCurrency: "INR",
        availability: "https://schema.org/InStock",
        url: `${BUSINESS.siteUrl}/institute#${course.slug}`,
      },
    })),
  };
}

export function buildLocalBusinessJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "ProfessionalService"],
    name: BUSINESS.entities.solutions,
    parentOrganization: { "@type": "Organization", name: BUSINESS.parentBrand },
    url: `${BUSINESS.siteUrl}/services`,
    telephone: BUSINESS.phone,
    email: BUSINESS.email,
    priceRange: "₹₹",
    address: {
      "@type": "PostalAddress",
      streetAddress: `${BUSINESS.address.line1}, ${BUSINESS.address.line2}`,
      addressLocality: BUSINESS.address.city,
      addressRegion: BUSINESS.address.state,
      postalCode: BUSINESS.address.postalCode,
      addressCountry: "IN",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: BUSINESS.address.geo.latitude,
      longitude: BUSINESS.address.geo.longitude,
    },
    openingHours: "Mo-Su 09:00-20:30",
    areaServed: ["Thane", "Navi Mumbai", "Mumbai", "Panvel", "India"],
    serviceType: [
      "Web Development",
      "Mobile App Development",
      "AI Automation & RAG Agents",
      "Embedded Systems & IoT Prototyping",
    ],
  };
}

export function buildStoreProductsJsonLd(products: Product[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: BUSINESS.entities.store,
    url: `${BUSINESS.siteUrl}/store`,
    itemListElement: products.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Product",
        name: product.name,
        description: product.description,
        sku: product.id,
        brand: { "@type": "Brand", name: BUSINESS.parentBrand },
        offers: {
          "@type": "Offer",
          price: product.price,
          priceCurrency: "INR",
          availability: product.inStock
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
          url: `${BUSINESS.siteUrl}/store#${product.slug}`,
          seller: { "@type": "Organization", name: BUSINESS.entities.solutions },
        },
      },
    })),
  };
}

export function buildBreadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${BUSINESS.siteUrl}${item.path}`,
    })),
  };
}

export function buildServicesJsonLd(services: ServiceOffering[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${BUSINESS.entities.solutions} — Services`,
    url: `${BUSINESS.siteUrl}/services`,
    itemListElement: services
      .filter((s) => s.isVisible !== false)
      .map((svc, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        item: {
          "@type": "Service",
          name: svc.title,
          description: svc.description,
          serviceType: svc.category,
          provider: {
            "@type": "LocalBusiness",
            name: BUSINESS.entities.solutions,
            telephone: BUSINESS.phone,
            areaServed: ["Thane", "Navi Mumbai", "Mumbai", "Panvel", "India"],
          },
          url: `${BUSINESS.siteUrl}/services#${svc.slug}`,
        },
      })),
  };
}

export function buildFaqJsonLd(faqs: FAQItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}
