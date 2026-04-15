import mongoose from 'mongoose';

const villeSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true },
    region: { type: String, default: 'Maroc' },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: {
        type: [Number], // [lng, lat]  — GeoJSON order
        required: true,
        validate: {
          validator: (v) => v.length === 2,
          message: 'coordinates doit contenir [lng, lat]',
        },
      },
    },
    demand: { type: Number, default: 0, min: 0 },   // total routing demand (kg)
    demands: {
      food:          { type: Number, default: 0 },   // kg/week
      medical:       { type: Number, default: 0 },
      shelter:       { type: Number, default: 0 },
      search_rescue: { type: Number, default: 0 },
      general:       { type: Number, default: 0 },
    },
    priority: { type: Number, default: 5, min: 1, max: 10 },
    timeWindow: {
      open: { type: Number, default: 0 },   // minutes from midnight
      close: { type: Number, default: 1440 },
    },
    accessibility: { type: Number, default: 1.0, min: 0, max: 1 },
    aidType: {
      type: String,
      enum: ['medical', 'food', 'shelter', 'search_rescue', 'general'],
      default: 'general',
    },
    destructionLevel: { type: Number, default: 0, min: 0, max: 5 }, // 0=intact 5=total
    requiresHelicopter: { type: Boolean, default: false },
    population: { type: Number, default: 0 },
    lastSupplied: { type: Date, default: null },
    isDepot: { type: Boolean, default: false },
  },
  { timestamps: true }
);

villeSchema.index({ location: '2dsphere' });
villeSchema.index({ nom: 1 });

export default mongoose.model('Ville', villeSchema);
