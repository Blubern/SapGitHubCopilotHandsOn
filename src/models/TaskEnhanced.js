const mongoose = require('mongoose');

/**
 * Enhanced Task Schema with GitHub Integration
 * Extends the original Task model with GitHub-specific fields
 */
const taskSchema = new mongoose.Schema({
    // Original Task fields
    title: {
        type: String,
        required: [true, 'Task title is required'],
        trim: true,
        maxlength: [100, 'Title cannot be more than 100 characters']
    },
    description: {
        type: String,
        trim: true,
        maxlength: [500, 'Description cannot be more than 500 characters']
    },
    priority: {
        type: String,
        enum: {
            values: ['Low', 'Medium', 'High'],
            message: 'Priority must be Low, Medium, or High'
        },
        default: 'Medium'
    },
    status: {
        type: String,
        enum: {
            values: ['Pending', 'In Progress', 'Completed'],
            message: 'Status must be Pending, In Progress, or Completed'
        },
        default: 'Pending'
    },
    dueDate: {
        type: Date,
        validate: {
            validator: function(value) {
                // Allow null/undefined for no due date
                if (!value) return true;
                // Due date should be in the future (allow current date)
                return value >= new Date().setHours(0, 0, 0, 0);
            },
            message: 'Due date must be today or in the future'
        }
    },

    // GitHub Integration fields
    githubId: {
        type: Number,
        sparse: true, // Allows multiple null values but unique non-null values
        index: true
    },
    githubNumber: {
        type: Number,
        sparse: true,
        index: true
    },
    githubUrl: {
        type: String,
        trim: true,
        validate: {
            validator: function(value) {
                if (!value) return true;
                return /^https:\/\/github\./.test(value);
            },
            message: 'GitHub URL must be a valid GitHub URL'
        }
    },
    githubRepository: {
        type: String,
        trim: true,
        validate: {
            validator: function(value) {
                if (!value) return true;
                return /^[a-zA-Z0-9\-_.]+\/[a-zA-Z0-9\-_.]+$/.test(value);
            },
            message: 'GitHub repository must be in format "owner/repo"'
        },
        index: true
    },
    githubAssignee: {
        type: String,
        trim: true,
        index: true
    },
    githubAuthor: {
        type: String,
        trim: true,
        index: true
    },
    githubLabels: [{
        type: String,
        trim: true
    }],
    isGitHubIssue: {
        type: Boolean,
        default: false,
        index: true
    },
    source: {
        type: String,
        enum: {
            values: ['local', 'github'],
            message: 'Source must be local or github'
        },
        default: 'local',
        index: true
    },

    // Synchronization metadata
    lastGitHubSync: {
        type: Date,
        default: null
    },
    gitHubSyncStatus: {
        type: String,
        enum: ['pending', 'synced', 'error', 'not_applicable'],
        default: 'not_applicable'
    },
    syncErrors: [{
        error: String,
        timestamp: {
            type: Date,
            default: Date.now
        }
    }],

    // Enhanced metadata
    tags: [{
        type: String,
        trim: true,
        lowercase: true
    }],
    estimatedHours: {
        type: Number,
        min: [0, 'Estimated hours cannot be negative'],
        max: [1000, 'Estimated hours cannot exceed 1000']
    },
    actualHours: {
        type: Number,
        min: [0, 'Actual hours cannot be negative'],
        max: [1000, 'Actual hours cannot exceed 1000']
    },
    category: {
        type: String,
        trim: true,
        maxlength: [50, 'Category cannot be more than 50 characters']
    }
}, {
    timestamps: true, // Adds createdAt and updatedAt
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

/**
 * Virtual fields for computed properties
 */

// Check if task is overdue
taskSchema.virtual('isOverdue').get(function() {
    if (!this.dueDate || this.status === 'Completed') return false;
    return new Date() > this.dueDate;
});

// Days until due (negative if overdue)
taskSchema.virtual('daysUntilDue').get(function() {
    if (!this.dueDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(this.dueDate);
    due.setHours(0, 0, 0, 0);
    return Math.ceil((due - today) / (1000 * 60 * 60 * 24));
});

// GitHub issue URL if it's a GitHub issue
taskSchema.virtual('githubIssueUrl').get(function() {
    if (!this.isGitHubIssue || !this.githubRepository || !this.githubNumber) return null;
    return `https://github.com/${this.githubRepository}/issues/${this.githubNumber}`;
});

// Priority score for sorting (High=3, Medium=2, Low=1)
taskSchema.virtual('priorityScore').get(function() {
    const scores = { High: 3, Medium: 2, Low: 1 };
    return scores[this.priority] || 1;
});

/**
 * Indexes for performance
 */
taskSchema.index({ status: 1, priority: 1 });
taskSchema.index({ dueDate: 1, status: 1 });
taskSchema.index({ createdAt: -1 });
taskSchema.index({ updatedAt: -1 });
taskSchema.index({ isGitHubIssue: 1, source: 1 });
taskSchema.index({ githubRepository: 1, githubNumber: 1 }, { unique: true, sparse: true });

/**
 * Instance methods
 */

// Mark task as completed
taskSchema.methods.complete = function() {
    this.status = 'Completed';
    return this.save();
};

// Mark task as in progress
taskSchema.methods.start = function() {
    this.status = 'In Progress';
    return this.save();
};

// Add a tag to the task
taskSchema.methods.addTag = function(tag) {
    if (!this.tags.includes(tag.toLowerCase())) {
        this.tags.push(tag.toLowerCase());
    }
    return this;
};

// Remove a tag from the task
taskSchema.methods.removeTag = function(tag) {
    this.tags = this.tags.filter(t => t !== tag.toLowerCase());
    return this;
};

// Update GitHub sync status
taskSchema.methods.updateSyncStatus = function(status, error = null) {
    this.gitHubSyncStatus = status;
    this.lastGitHubSync = new Date();
    
    if (error) {
        this.syncErrors.push({
            error: error.toString(),
            timestamp: new Date()
        });
        // Keep only last 5 errors
        if (this.syncErrors.length > 5) {
            this.syncErrors = this.syncErrors.slice(-5);
        }
    }
    
    return this;
};

/**
 * Static methods
 */

// Find tasks by GitHub repository
taskSchema.statics.findByRepository = function(repository) {
    return this.find({ githubRepository: repository, isGitHubIssue: true });
};

// Find overdue tasks
taskSchema.statics.findOverdue = function() {
    return this.find({
        dueDate: { $lt: new Date() },
        status: { $ne: 'Completed' }
    });
};

// Find tasks by priority
taskSchema.statics.findByPriority = function(priority) {
    return this.find({ priority });
};

// Get task statistics
taskSchema.statics.getStatistics = async function() {
    const stats = await this.aggregate([
        {
            $group: {
                _id: null,
                total: { $sum: 1 },
                pending: { $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] } },
                inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
                completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
                high: { $sum: { $cond: [{ $eq: ['$priority', 'High'] }, 1, 0] } },
                medium: { $sum: { $cond: [{ $eq: ['$priority', 'Medium'] }, 1, 0] } },
                low: { $sum: { $cond: [{ $eq: ['$priority', 'Low'] }, 1, 0] } },
                githubIssues: { $sum: { $cond: [{ $eq: ['$isGitHubIssue', true] }, 1, 0] } },
                localTasks: { $sum: { $cond: [{ $eq: ['$source', 'local'] }, 1, 0] } }
            }
        }
    ]);

    // Count overdue tasks
    const overdueCount = await this.countDocuments({
        dueDate: { $lt: new Date() },
        status: { $ne: 'Completed' }
    });

    return {
        ...(stats[0] || {}),
        overdue: overdueCount
    };
};

/**
 * Middleware hooks
 */

// Pre-save middleware to handle GitHub task logic
taskSchema.pre('save', function(next) {
    // If it's a GitHub issue, ensure the source is set correctly
    if (this.isGitHubIssue) {
        this.source = 'github';
        
        // Update sync status if not set
        if (!this.gitHubSyncStatus || this.gitHubSyncStatus === 'not_applicable') {
            this.gitHubSyncStatus = 'pending';
        }
    } else {
        // For local tasks, ensure GitHub fields are not set
        this.source = 'local';
        this.gitHubSyncStatus = 'not_applicable';
    }
    
    next();
});

// Post-save middleware for logging
taskSchema.post('save', function(doc) {
    if (doc.isGitHubIssue) {
        console.log(`💾 GitHub issue task saved: ${doc.title} (#${doc.githubNumber})`);
    } else {
        console.log(`💾 Local task saved: ${doc.title}`);
    }
});

/**
 * Transform JSON output
 */
taskSchema.set('toJSON', {
    transform: function(doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        
        // Don't expose sync errors in normal JSON output
        if (ret.syncErrors && ret.syncErrors.length === 0) {
            delete ret.syncErrors;
        }
        
        return ret;
    }
});

const Task = mongoose.model('Task', taskSchema);

module.exports = Task;