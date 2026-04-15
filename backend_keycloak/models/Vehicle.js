import mongoose from 'mongoose';

const vehicleSchema = new mongoose.Schema(
  {
    vehicle_id: { type: String, required: true, unique: true },
    label:      { type: String, required: true },
    vehicle_type: {
      type: String,
      enum: ['camion', '4x4', 'helicoptere'],
      required: true,
    },
    capacity:   { type: Number, required: true },
    status: {
      type: String,
      enum: ['disponible', 'en_mission', 'en_maintenance'],
      default: 'disponible',
    },
    depot_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ville',
      required: true,
    },
    // Assigned chauffeur (Keycloak user)
    chauffeur_id:       { type: String, default: null },
    chauffeur_username: { type: String, default: null },
    // Work shift in minutes from midnight  (e.g. 480 = 08:00, 1200 = 20:00)
    shift_start: { type: Number, default: 480 },
    shift_end:   { type: Number, default: 1200 },
  },
  { timestamps: true }
);

vehicleSchema.index({ depot_id: 1, status: 1 });
vehicleSchema.index({ chauffeur_id: 1 });

export default mongoose.model('Vehicle', vehicleSchema);
