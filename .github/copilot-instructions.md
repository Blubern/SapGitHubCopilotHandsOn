# GitHub Copilot Instructions for Task Manager Project

## Project Overview
This is a collaborative team task management application built with React (frontend) and Node.js/Express (backend). The project follows a monorepo structure and aims to be developer-friendly, scalable, and maintainable.

## General Coding Guidelines

### 🎯 Code Style & Standards

**JavaScript/Node.js Backend:**
- Use ES6+ features (const/let, arrow functions, destructuring, async/await)
- Follow camelCase naming convention for variables and functions
- Use PascalCase for class names and constructors
- Prefer `const` over `let`, avoid `var`
- Use meaningful, descriptive variable and function names
- Maximum line length: 100 characters
- Use semicolons consistently
- Prefer template literals over string concatenation

**React Frontend:**
- Use functional components with hooks over class components
- Follow JSX naming conventions (PascalCase for components, camelCase for props)
- Use React fragments (`<>`) instead of unnecessary div wrappers
- Destructure props and state for cleaner code
- Use custom hooks for reusable stateful logic
- Keep components small and focused (single responsibility)

### 📁 File Organization

**Backend Structure:**
```
backend/
├── src/
│   ├── routes/          # API endpoint definitions
│   ├── models/          # Data models and validation
│   ├── middleware/      # Custom middleware functions
│   ├── services/        # Business logic layer
│   ├── utils/           # Helper functions
│   └── config/          # Configuration files
```

**Frontend Structure:**
```
frontend/src/
├── components/          # Reusable UI components
├── pages/              # Main page components
├── hooks/              # Custom React hooks
├── services/           # API calls and external services
├── utils/              # Helper functions
├── contexts/           # React contexts
└── styles/             # Component-specific styles
```

### 🔧 API Development Guidelines

**RESTful API Design:**
- Use proper HTTP methods (GET, POST, PUT, DELETE)
- Follow REST conventions for URL structure
- Use plural nouns for resource endpoints (`/api/tasks`, not `/api/task`)
- Include API versioning in URLs when needed (`/api/v1/tasks`)
- Return appropriate HTTP status codes (200, 201, 400, 404, 500)
- Use consistent JSON response format

### ⚛️ React Component Guidelines

**Component Structure:**
```javascript
import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types'; // Use for prop validation
import './ComponentName.css';

const ComponentName = ({ prop1, prop2, onAction }) => {
  // 1. Hooks at the top
  const [state, setState] = useState(initialValue);
  
  // 2. Effects
  useEffect(() => {
    // Effect logic
  }, [dependencies]);

  // 3. Event handlers
  const handleAction = (event) => {
    // Handler logic
  };

  // 4. Render helpers (if needed)
  const renderHelper = () => {
    return <div>Helper content</div>;
  };

  // 5. Main render
  return (
    <div className="component-name">
      {/* JSX content */}
    </div>
  );
};

// PropTypes definition
ComponentName.propTypes = {
  prop1: PropTypes.string.isRequired,
  prop2: PropTypes.number,
  onAction: PropTypes.func.isRequired
};

export default ComponentName;
```

**State Management:**
- Use `useState` for local component state
- Use `useContext` for shared state across components
- Consider useReducer for complex state logic
- Lift state up when multiple components need the same data
- Keep state as close to where it's used as possible

### 🎨 Styling Guidelines

**CSS Organization:**
- Use CSS modules or component-specific CSS files
- Follow BEM naming convention: `.component-name__element--modifier`
- Use CSS custom properties (variables) for consistent theming
- Mobile-first responsive design approach
- Prefer flexbox and grid over floats for layouts

**CSS Variables (Define in `:root`):**
```css
:root {
  --primary-color: #0066cc;
  --secondary-color: #6c757d;
  --success-color: #28a745;
  --danger-color: #dc3545;
  --warning-color: #ffc107;
  
  --font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  --border-radius: 8px;
  --box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  --transition: all 0.2s ease;
}
```

### 🔐 Security Best Practices

**Authentication & Authorization:**
- Always validate JWT tokens on protected routes
- Use bcryptjs for password hashing (minimum 10 rounds)
- Implement rate limiting for authentication endpoints
- Never expose sensitive data in API responses
- Use HTTPS in production environments

**Input Validation:**
- Validate all user inputs on both client and server
- Sanitize data before database operations
- Use parameterized queries to prevent SQL injection
- Implement CORS properly for cross-origin requests
- Validate file uploads if implemented

### 📊 Error Handling

**Backend Error Handling:**
```javascript
// Global error handler middleware
const errorHandler = (err, req, res, next) => {
  console.error('Error:', err);
  
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Validation Error',
      details: err.details
    });
  }
  
  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({
      error: 'Unauthorized access'
    });
  }
  
  // Default error
  res.status(500).json({
    error: 'Internal server error'
  });
};
```

**Frontend Error Handling:**
- Use try-catch blocks for async operations
- Display user-friendly error messages
- Implement loading states for better UX
- Log errors for debugging purposes
- Provide fallback UI for error states

### 🧪 Testing Guidelines

**Backend Testing:**
- Write unit tests for business logic functions
- Test API endpoints with different input scenarios
- Mock external dependencies
- Test authentication and authorization flows
- Aim for at least 80% code coverage

**Frontend Testing:**
- Test component rendering with different props
- Test user interactions and event handlers
- Test API integration with mocked responses
- Use React Testing Library for component tests
- Test accessibility features

### 📈 Performance Guidelines

**Backend Performance:**
- Use database indexing for frequently queried fields
- Implement API pagination for large datasets
- Use connection pooling for database connections
- Cache frequently accessed data when appropriate
- Optimize database queries (avoid N+1 queries)

**Frontend Performance:**
- Use React.memo for expensive component renders
- Implement code splitting for large applications
- Optimize images and assets
- Use lazy loading for non-critical components
- Minimize bundle size with tree shaking

### 🔄 Git Workflow

**Commit Messages:**
Follow conventional commit format:
```
type(scope): description

feat(auth): add JWT token refresh functionality
fix(tasks): resolve task deletion bug
docs(readme): update installation instructions
style(components): fix button hover states
refactor(api): extract validation middleware
test(users): add user registration tests
```

**Branch Naming:**
- `feature/feature-name` - New features
- `fix/bug-description` - Bug fixes
- `refactor/component-name` - Code refactoring
- `docs/documentation-update` - Documentation updates

**Pull Request Guidelines:**
- Write clear PR descriptions with context
- Include screenshots for UI changes
- Reference related issues with `Closes #123`
- Request appropriate reviewers
- Ensure all tests pass before merging

### 📚 Documentation

**Code Documentation:**
- Use JSDoc for function documentation
- Add inline comments for complex business logic
- Document API endpoints with examples
- Keep README files up to date
- Document environment variables and configuration

**API Documentation Example:**
```javascript
/**
 * Creates a new task
 * @param {Object} taskData - Task information
 * @param {string} taskData.title - Task title (required)
 * @param {string} taskData.description - Task description
 * @param {string} taskData.priority - Task priority (low, medium, high)
 * @returns {Promise<Task>} Created task object
 * @throws {ValidationError} When task data is invalid
 */
async function createTask(taskData) {
  // Implementation
}
```

### 🚀 Deployment Guidelines

**Environment Variables:**
- Use `.env` files for configuration
- Never commit sensitive data to version control
- Document all required environment variables
- Use different configs for dev/staging/production
- Validate required environment variables on startup

**Production Checklist:**
- [ ] All environment variables configured
- [ ] Database migrations applied
- [ ] SSL certificates configured
- [ ] Error monitoring set up
- [ ] Backup strategies in place
- [ ] Performance monitoring enabled
- [ ] Security headers configured

## Project-Specific Guidelines

### Task Manager Domain Logic

**Task Status Flow:**
- `todo` → `in-progress` → `completed`
- Allow status changes in any direction for flexibility
- Track status change history if needed

**Priority Levels:**
- `low` - Nice to have features, non-urgent bugs
- `medium` - Standard features and improvements
- `high` - Critical features, security issues, blocking bugs

**Team Permissions:**
- `owner` - Full control over team and its resources
- `admin` - Can manage team members and boards
- `member` - Can create and manage tasks, limited admin access

### API Consistency

**Naming Conventions:**
- Use consistent field names across all models
- `createdAt` and `updatedAt` for timestamps
- `id` for primary identifiers
- Boolean fields should start with `is` (e.g., `isActive`, `isPrivate`)

**Response Patterns:**
- Always return the full object after create/update operations
- Use consistent error message formats
- Include relevant metadata (timestamps, counts, etc.)

Remember: These guidelines are meant to ensure consistency and maintainability. When in doubt, prioritize readability and team collaboration over clever code tricks.