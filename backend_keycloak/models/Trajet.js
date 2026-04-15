import mongoose from 'mongoose';

const routeStopSchema = new mongoose.Schema(
  {
    vehicle_id:          { type: String, required: true },
    vehicle_type:        { type: String, enum: ['camion', '4x4', 'helicoptere'], default: 'camion' },
    chauffeur_id:        { type: String, default: null },
    chauffeur_username:  { type: String, default: null },
    depot:               { type: mongoose.Schema.Types.ObjectId, ref: 'Ville' },
    stops:             [{ type: mongoose.Schema.Types.ObjectId, ref: 'Ville' }],
    coords:            [[Number]],
    distance_km:       Number,
    duration_min:      Number,
    total_demand:      Number,
    tardiness_penalty: { type: Number, default: 0 },
    // Mission tracking
    mission_status:    { type: String, enum: ['planifiee', 'en_cours', 'terminee'], default: 'planifiee' },
    completed_stops:   [{ type: String }],   // stop IDs marked done by chauffeur
    started_at:        { type: Date, default: null },
    completed_at:      { type: Date, default: null },
  },
  { _id: false }
);

const trajetSchema = new mongoose.Schema(
  {
    crisisId:           { type: String, default: 'maroc-humanitaire' },
    depot:              { type: mongoose.Schema.Types.ObjectId, ref: 'Ville' },
    routes:             [routeStopSchema],
    total_distance_km:  { type: Number, required: true },
    objective_score:    { type: Number, required: true },
    solver_status: {
      type: String,
      enum: ['OPTIMAL', 'FEASIBLE', 'INFEASIBLE', 'ERROR'],
      required: true,
    },
    weights: {
      w1: { type: Number, default: 1.0 },
      w2: { type: Number, default: 10.0 },
    },
    num_vehicles:        Number,
    computation_time_ms: Number,
    triggeredBy:         { type: String },
    triggeredByUsername: { type: String },
  },
  { timestamps: true }
);

trajetSchema.index({ createdAt: -1 });
trajetSchema.index({ solver_status: 1 });
trajetSchema.index({ 'routes.chauffeur_id': 1 });

export default mongoose.model('Trajet', trajetSchema);
