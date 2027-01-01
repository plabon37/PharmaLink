// Mongoose WebsiteContent model storing draft and published CMS content blocks for the public site.
import mongoose, { Document, Model, Schema } from "mongoose";

export interface IHeroSlide {
  imageUrl: string;
  badge: string;
  title: string;
  subtitle: string;
}

export interface IWebsiteContentBlock {
  siteName: string;
  siteTagline: string;
  logoUrl: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroImages: string[];
  heroSlides: IHeroSlide[];
  heroSlideIntervalMs: number;
  aboutTitle: string;
  aboutDescription: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  footerText: string;
}

export interface IWebsiteContent extends Document {
  _id: mongoose.Types.ObjectId;
  key: string;
  draft: IWebsiteContentBlock;
  published: IWebsiteContentBlock;
  publishedAt?: Date;
  updatedAt: Date;
}

// Subdocument schema for individual carousel slides in the landing hero
const heroSlideSchema = new Schema<IHeroSlide>(
  {
    imageUrl: { type: String, required: true, trim: true },
    badge: { type: String, default: "", trim: true },
    title: { type: String, default: "", trim: true },
    subtitle: { type: String, default: "", trim: true },
  },
  { _id: false }
);

// Reusable content block schema embedded twice (draft vs. published) with PharmaLink defaults
const contentBlockSchema = new Schema<IWebsiteContentBlock>(
  {
    siteName: { type: String, default: "PharmaLink" },
    siteTagline: {
      type: String,
      default: "Trusted Pharmacy Marketplace",
    },
    logoUrl: { type: String, default: "" },
    heroBadge: {
      type: String,
      default: "5 km Verified Local Pharmacy Network",
    },
    heroTitle: {
      type: String,
      default: "Trusted Local Pharmacies, Delivered Within 5 km.",
    },
    heroSubtitle: {
      type: String,
      default:
        "Discover approved pharmacies near your location, browse live medicine catalogues, upload prescriptions when required, and track orders effortlessly.",
    },
    heroImageUrl: { type: String, default: "" },
    heroImages: { type: [String], default: [] },
    heroSlides: { type: [heroSlideSchema], default: [] },
    heroSlideIntervalMs: { type: Number, default: 4000 },
    aboutTitle: { type: String, default: "About PharmaLink" },
    aboutDescription: {
      type: String,
      default:
        "PharmaLink connects patients directly with licensed, Super Admin-verified neighborhood pharmacies within a 5 km radius. Each pharmacy manages its own live inventory, transparent distance-based delivery charges, and direct fulfillment.",
    },
    contactEmail: { type: String, default: "support@pharmalink.local" },
    contactPhone: { type: String, default: "+880 1700-000000" },
    contactAddress: { type: String, default: "Dhaka, Bangladesh" },
    footerText: {
      type: String,
      default:
        "Multi-pharmacy medicine ordering marketplace connecting customers with approved local pharmacies within 5 km.",
    },
  },
  { _id: false }
);

// Singleton document keyed by "default" enabling admin draft edits before publishing live
const websiteContentSchema = new Schema<IWebsiteContent>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: "default",
    },
    draft: {
      type: contentBlockSchema,
      default: () => ({}),
    },
    published: {
      type: contentBlockSchema,
      default: () => ({}),
    },
    publishedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

export const WebsiteContentModel: Model<IWebsiteContent> =
  mongoose.models.WebsiteContent ||
  mongoose.model<IWebsiteContent>("WebsiteContent", websiteContentSchema);
