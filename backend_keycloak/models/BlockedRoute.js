import mongoose from 'mongoose';

const blockedRouteSchema = new mongoose.Schema(
  {
    from_ville: { type: mongoose.Schema.Types.ObjectId, ref: 'Ville', required: true },
    to_ville:   { type: mongoose.Schema.Types.ObjectId, ref: 'Ville', required: true },
    reason:     { type: String, default: '' },
    bidirectional: { type: Boolean, default: true },
    active:     { type: Boolean, default: true },
    createdBy:  { type: String },
    createdByUsername: { type: String },
  },
  { timestamps: true }
);

// Prevent exact duplicate arcs
blockedRouteSchema.index({ from_ville: 1, to_ville: 1 }, { unique: true });

export default mongoose.model('BlockedRoute', blockedRouteSchema);
