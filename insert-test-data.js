// Script to insert test data into the Task collection for backend API testing
const mongoose = require('mongoose');
const Task = require('./src/models/Task');
require('dotenv').config({ path: './.env' });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/taskmanager';

const testTasks = [
  {
    title: 'Write documentation',
    description: 'Prepare and update the project documentation.',
    priority: 'High',
    status: 'Pending',
    dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) // 3 days from now
  },
  {
    title: 'Implement authentication',
    description: 'Add JWT-based authentication to the backend.',
    priority: 'Medium',
    status: 'In Progress',
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
  },
  {
    title: 'Fix bug #42',
    description: 'Resolve the issue with task deletion.',
    priority: 'Low',
    status: 'Completed',
    dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000) // 5 days from now
  },
  {
    title: 'Refactor codebase',
    description: 'Improve code structure and readability.',
    priority: 'Medium',
    status: 'Pending',
    dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) // 10 days from now
  },
  {
    title: 'Update dependencies',
    description: 'Upgrade all npm packages to latest versions.',
    priority: 'High',
    status: 'Pending',
    dueDate: null
  }
];

async function insertTestData() {
  try {
    await mongoose.connect(MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    await Task.deleteMany({}); // Clear existing data
    const inserted = await Task.insertMany(testTasks);
    console.log(`Inserted ${inserted.length} test tasks.`);
  } catch (err) {
    console.error('Error inserting test data:', err);
  } finally {
    await mongoose.disconnect();
  }
}

insertTestData();
