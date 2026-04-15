import mongoose from 'mongoose';

const logEntrySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: [
        'SOLVE_TRIGGERED',
        'HISTORY_VIEWED',
        'VILLE_CREATED',
        'VILLE_UPDATED',
        'VILLE_DELETED',
        'LOGIN',
        'MAP_VIEWED',
        'DASHBOARD_VIEWED',
      ],
      required: true,
    },
    timestamp: { type: Date, default: Date.now },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const userLogSchema = new mongoose.Schema(
  {
    keycloak_id: { type: String, required: true },
    username: { type: String },
    email: { type: String },
    role: { type: String, enum: ['admin', 'analyst', 'unknown'], default: 'unknown' },
    logs: [logEntrySchema],
    lastLogin: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

userLogSchema.index({ keycloak_id: 1 }, { unique: true });

export default mongoose.model('UserLog', userLogSchema);
