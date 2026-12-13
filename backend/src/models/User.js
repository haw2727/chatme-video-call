import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
    firstName:       { type: String, required: true },
    lastName:        { type: String, required: true },
    fullName:        { type: String },
    email:           { type: String, required: true, unique: true },
    password:        { type: String, required: true, minlength: 8 },
    bio:             { type: String, default: "" },
    profilePic:      { type: String, default: "" },
    location:        { type: String, default: "" },
    nativeLanguage:  { type: String, default: "" },
    learningLanguage:{ type: String, default: "" },
    isOnline:        { type: Boolean, default: false },
    lastSeen:        { type: Date, default: Date.now },
    friends:         [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    isAdmin:         { type: Boolean, default: false },
}, { timestamps: true });

// Pre-save: compute fullName + hash password if changed
userSchema.pre('save', async function () {
    if (this.firstName && this.lastName) {
        this.fullName = `${this.firstName} ${this.lastName}`;
    }

    if (!this.isModified('password')) return;

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

// Also keep fullName in sync when findByIdAndUpdate is called with firstName/lastName
userSchema.pre('findOneAndUpdate', function () {
    const update = this.getUpdate();
    const set = update?.$set || update;
    if (set?.firstName || set?.lastName) {
        const firstName = set.firstName || this._conditions?.firstName;
        const lastName  = set.lastName  || this._conditions?.lastName;
        if (firstName && lastName) {
            if (update.$set) update.$set.fullName = `${firstName} ${lastName}`;
            else update.fullName = `${firstName} ${lastName}`;
        }
    }
});

userSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model('User', userSchema);

export default User;
