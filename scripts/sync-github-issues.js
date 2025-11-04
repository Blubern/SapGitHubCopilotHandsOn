#!/usr/bin/env node

/**
 * GitHub Issues to Tasks Synchronization Script
 * 
 * This script fetches all open GitHub issues involving the authenticated user
 * and converts them to tasks in the Task Manager database.
 * 
 * Usage:
 *   node scripts/sync-github-issues.js
 * 
 * Environment Variables Required:
 *   - GITHUB_PERSONAL_ACCESS_TOKEN: GitHub PAT with repo access
 *   - MONGODB_URI: MongoDB connection string
 *   - GITHUB_USERNAME: Your GitHub username (optional, defaults to I308645)
 */

const mongoose = require('mongoose');
const axios = require('axios');
require('dotenv').config();

// Import the enhanced Task model
const Task = require('../src/models/TaskEnhanced');

class GitHubIssueSync {
    constructor() {
        this.githubToken = process.env.GITHUB_PERSONAL_ACCESS_TOKEN;
        this.githubUsername = process.env.GITHUB_USERNAME || 'I308645';
        this.githubApiBase = 'https://github.tools.sap/api/v3';
        this.mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/taskmanager';
        
        if (!this.githubToken) {
            console.error('❌ GITHUB_PERSONAL_ACCESS_TOKEN is required');
            process.exit(1);
        }

        // Configure axios for GitHub API
        this.githubApi = axios.create({
            baseURL: this.githubApiBase,
            headers: {
                'Authorization': `Bearer ${this.githubToken}`,
                'Accept': 'application/vnd.github.v3+json',
                'User-Agent': 'TaskManager-GitHubSync/1.0.0'
            }
        });
    }

    /**
     * Connect to MongoDB
     */
    async connectToDatabase() {
        try {
            console.log('🔌 Connecting to MongoDB...');
            await mongoose.connect(this.mongoUri);
            console.log('✅ Connected to MongoDB');
        } catch (error) {
            console.error('❌ Failed to connect to MongoDB:', error.message);
            throw error;
        }
    }

    /**
     * Disconnect from MongoDB
     */
    async disconnectFromDatabase() {
        try {
            await mongoose.disconnect();
            console.log('🔌 Disconnected from MongoDB');
        } catch (error) {
            console.warn('⚠️ Error disconnecting from MongoDB:', error.message);
        }
    }

    /**
     * Fetch all open GitHub issues involving the user
     */
    async fetchGitHubIssues() {
        try {
            console.log(`🔍 Fetching GitHub issues for user: ${this.githubUsername}`);
            
            // Search for issues involving the user
            const searchQuery = `involves:${this.githubUsername} is:open is:issue`;
            
            const response = await this.githubApi.get('/search/issues', {
                params: {
                    q: searchQuery,
                    sort: 'updated',
                    order: 'desc',
                    per_page: 100
                }
            });

            const issues = response.data.items || [];
            console.log(`📋 Found ${issues.length} open GitHub issues`);
            
            return issues;
        } catch (error) {
            console.error('❌ Error fetching GitHub issues:', error.message);
            if (error.response) {
                console.error('Response data:', error.response.data);
                console.error('Status code:', error.response.status);
            }
            throw error;
        }
    }

    /**
     * Extract repository information from GitHub issue
     */
    extractRepositoryInfo(issue) {
        try {
            const repoUrl = issue.repository_url;
            if (repoUrl) {
                const parts = repoUrl.split('/');
                return parts.slice(-2).join('/'); // owner/repo
            }
            
            // Fallback: extract from HTML URL
            if (issue.html_url) {
                const urlParts = issue.html_url.split('/');
                const repoIndex = urlParts.findIndex(part => part === 'github.tools.sap') + 1;
                if (repoIndex > 0 && urlParts[repoIndex + 1]) {
                    return `${urlParts[repoIndex]}/${urlParts[repoIndex + 1]}`;
                }
            }
            
            return 'Unknown Repository';
        } catch (error) {
            console.warn('⚠️ Could not extract repository info:', error.message);
            return 'Unknown Repository';
        }
    }

    /**
     * Map GitHub labels to Task Manager priority
     */
    mapPriorityFromLabels(labels = []) {
        const labelNames = labels.map(label => 
            (typeof label === 'string' ? label : label.name || '').toLowerCase()
        );

        // High priority indicators
        if (labelNames.some(name => 
            name.includes('high') || 
            name.includes('urgent') || 
            name.includes('critical') ||
            name.includes('p0') ||
            name.includes('p1') ||
            name.includes('bug') ||
            name.includes('security')
        )) {
            return 'High';
        }

        // Medium priority indicators
        if (labelNames.some(name => 
            name.includes('medium') || 
            name.includes('normal') ||
            name.includes('p2') ||
            name.includes('feature') ||
            name.includes('enhancement')
        )) {
            return 'Medium';
        }

        // Default to Low
        return 'Low';
    }

    /**
     * Extract due date from issue body or labels
     */
    extractDueDate(issue) {
        try {
            const bodyText = issue.body || '';
            
            // Look for due date patterns in body
            const dueDatePatterns = [
                /due:\s*(\d{4}-\d{2}-\d{2})/i,
                /deadline:\s*(\d{4}-\d{2}-\d{2})/i,
                /target:\s*(\d{4}-\d{2}-\d{2})/i
            ];

            for (const pattern of dueDatePatterns) {
                const match = bodyText.match(pattern);
                if (match) {
                    const date = new Date(match[1]);
                    if (!isNaN(date.getTime())) {
                        return date;
                    }
                }
            }

            // Check labels for due dates
            if (issue.labels) {
                for (const label of issue.labels) {
                    const labelName = typeof label === 'string' ? label : label.name || '';
                    const match = labelName.match(/due[:\-_](\d{4}-\d{2}-\d{2})/i);
                    if (match) {
                        const date = new Date(match[1]);
                        if (!isNaN(date.getTime())) {
                            return date;
                        }
                    }
                }
            }

            return null;
        } catch (error) {
            console.warn('⚠️ Error extracting due date:', error.message);
            return null;
        }
    }

    /**
     * Convert GitHub issue to Task object
     */
    convertIssueToTask(issue) {
        try {
            const repository = this.extractRepositoryInfo(issue);
            const priority = this.mapPriorityFromLabels(issue.labels);
            const dueDate = this.extractDueDate(issue);
            
            // Truncate description to fit Task model limits
            let description = issue.body || 'No description provided';
            if (description.length > 500) {
                description = description.substring(0, 497) + '...';
            }

            const task = {
                title: issue.title,
                description: description,
                priority: priority,
                status: 'Pending', // New GitHub issues start as Pending
                dueDate: dueDate,
                
                // GitHub-specific fields
                githubId: issue.id,
                githubNumber: issue.number,
                githubUrl: issue.html_url,
                githubRepository: repository,
                githubAssignee: issue.assignee?.login || null,
                githubAuthor: issue.user?.login || null,
                githubLabels: issue.labels?.map(label => 
                    typeof label === 'string' ? label : label.name || ''
                ) || [],
                
                // Source and sync info
                isGitHubIssue: true,
                source: 'github',
                lastGitHubSync: new Date(),
                gitHubSyncStatus: 'synced',
                
                // Additional metadata
                category: 'GitHub Issue',
                tags: ['github', repository.split('/')[0]] // Add org/user as tag
            };

            return task;
        } catch (error) {
            console.error('❌ Error converting issue to task:', error.message);
            throw error;
        }
    }

    /**
     * Save or update task in database
     */
    async saveTask(taskData) {
        try {
            // Check if task already exists
            const existingTask = await Task.findOne({
                githubId: taskData.githubId
            });

            if (existingTask) {
                // Update existing task
                Object.assign(existingTask, taskData);
                existingTask.lastGitHubSync = new Date();
                existingTask.gitHubSyncStatus = 'synced';
                
                const updatedTask = await existingTask.save();
                console.log(`🔄 Updated existing task: ${updatedTask.title} (GitHub #${taskData.githubNumber})`);
                return { action: 'updated', task: updatedTask };
            } else {
                // Create new task
                const newTask = new Task(taskData);
                const savedTask = await newTask.save();
                console.log(`✅ Created new task: ${savedTask.title} (GitHub #${taskData.githubNumber})`);
                return { action: 'created', task: savedTask };
            }
        } catch (error) {
            console.error(`❌ Error saving task for GitHub #${taskData.githubNumber}:`, error.message);
            throw error;
        }
    }

    /**
     * Main synchronization process
     */
    async syncIssues() {
        const startTime = Date.now();
        let stats = {
            total: 0,
            created: 0,
            updated: 0,
            errors: 0,
            skipped: 0
        };

        try {
            console.log('🚀 Starting GitHub Issues synchronization...');
            console.log(`👤 User: ${this.githubUsername}`);
            console.log(`🔗 GitHub API: ${this.githubApiBase}`);
            console.log(`📊 Database: ${this.mongoUri}`);
            console.log('─'.repeat(60));

            // Connect to database
            await this.connectToDatabase();

            // Fetch GitHub issues
            const issues = await this.fetchGitHubIssues();
            stats.total = issues.length;

            if (issues.length === 0) {
                console.log('📭 No open GitHub issues found');
                return stats;
            }

            console.log(`\n📋 Processing ${issues.length} GitHub issues...\n`);

            // Process each issue
            for (let i = 0; i < issues.length; i++) {
                const issue = issues[i];
                
                try {
                    console.log(`[${i + 1}/${issues.length}] Processing: ${issue.title}`);
                    console.log(`   🔗 ${issue.html_url}`);
                    console.log(`   📊 Priority: ${this.mapPriorityFromLabels(issue.labels)}`);
                    
                    // Convert issue to task
                    const taskData = this.convertIssueToTask(issue);
                    
                    // Save to database
                    const result = await this.saveTask(taskData);
                    
                    if (result.action === 'created') {
                        stats.created++;
                    } else if (result.action === 'updated') {
                        stats.updated++;
                    }
                    
                    console.log(`   ✅ ${result.action.charAt(0).toUpperCase() + result.action.slice(1)} successfully\n`);
                    
                } catch (error) {
                    stats.errors++;
                    console.error(`   ❌ Error processing issue #${issue.number}: ${error.message}\n`);
                }
            }

        } catch (error) {
            console.error('❌ Synchronization failed:', error.message);
            throw error;
        } finally {
            await this.disconnectFromDatabase();
        }

        // Print summary
        const duration = Math.round((Date.now() - startTime) / 1000);
        console.log('─'.repeat(60));
        console.log('📊 SYNCHRONIZATION SUMMARY');
        console.log('─'.repeat(60));
        console.log(`⏱️  Duration: ${duration} seconds`);
        console.log(`📋 Total Issues: ${stats.total}`);
        console.log(`✅ Created Tasks: ${stats.created}`);
        console.log(`🔄 Updated Tasks: ${stats.updated}`);
        console.log(`❌ Errors: ${stats.errors}`);
        console.log(`📈 Success Rate: ${stats.total > 0 ? Math.round(((stats.created + stats.updated) / stats.total) * 100) : 0}%`);
        console.log('─'.repeat(60));

        if (stats.created > 0 || stats.updated > 0) {
            console.log('🎉 GitHub issues have been synchronized to your Task Manager!');
            console.log('🌐 View them at: http://localhost:3000/public/github-kanban.html');
        }

        return stats;
    }
}

/**
 * Main execution function
 */
async function main() {
    try {
        const sync = new GitHubIssueSync();
        const stats = await sync.syncIssues();
        
        // Exit with error code if there were issues
        if (stats.errors > 0) {
            console.log(`\n⚠️ Completed with ${stats.errors} errors`);
            process.exit(1);
        }
        
        console.log('\n🎯 Synchronization completed successfully!');
        process.exit(0);
        
    } catch (error) {
        console.error('\n💥 Synchronization failed:', error.message);
        process.exit(1);
    }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n🛑 Received interrupt signal, shutting down gracefully...');
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\n🛑 Received terminate signal, shutting down gracefully...');
    process.exit(0);
});

// Run the script if called directly
if (require.main === module) {
    main();
}

module.exports = GitHubIssueSync;