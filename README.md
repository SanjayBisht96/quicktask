# QuickTasks - Task Management Application

Website URL: https://quicktask-iota.vercel.app/

A modern, collaborative task management application built with Next.js 15, Supabase, and Material-UI. Manage your tasks efficiently with real-time collaboration features.

## 🚀 Features

### Core Functionality
- **Task Management**: Create, edit, delete, and organize tasks with priorities and due dates
- **Task Groups**: Organize tasks into hierarchical groups for better project management
- **Shared Groups**: Collaborate with team members on shared task groups with role-based permissions
- **Real-time Updates**: Live synchronization of task changes across all users
- **Notification**: used `Resend` to email group invite links (currently can send invite emails to self only since dont own a domain)
- **Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices

### Technical Features
- **Authentication**: Secure user authentication with Supabase Auth
- **Role-based Access**: View and edit permissions for shared groups
- **Real-time Subscriptions**: Live updates using Supabase real-time features
- **Modern UI**: Material-UI components with dark/light theme support
- **Type Safety**: Full TypeScript implementation
- **API Routes**: RESTful API endpoints for all CRUD operations

### User Experience
- **Intuitive Interface**: Clean, modern design with Material React Table
- **Performance**: Optimized with Next.js App Router and server components

## 🏗️ Architecture

### Frontend Architecture
```
├── app/                          # Next.js App Router
│   ├── api/                      # API routes
│   │   ├── shared-groups/        # Shared groups endpoints
│   │   ├── task-groups/          # Task groups endpoints
│   │   └── tasks/                # Task management endpoints
│   ├── auth/                     # Authentication pages
│   ├── protected/                # Protected routes
│   │   ├── shared-groups/        # Shared groups management
│   │   └── task-groups/          # Task groups management
│   └── layout.tsx                # Root layout
├── components/                   # Reusable UI components
│   ├── auth/                     # Authentication components
│   ├── ui/                       # shadcn/ui components
│   └── tutorial/                 # Onboarding components
├── lib/                          # Utility libraries
│   ├── supabase/                 # Supabase client configuration
│   └── utils.ts                  # Helper functions
└── __tests__/                    # Test utilities
```

### Backend Architecture
- **Database**: PostgreSQL via Supabase
- **Authentication**: Supabase Auth with SSR support
- **Real-time**: Supabase real-time subscriptions
- **API**: Next.js API routes with RESTful design


### Key Technologies
- **Framework**: Next.js 15 with App Router
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth
- **UI Library**: Material-UI (MUI)
- **Testing**: Vitest + React Testing Library
- **Type Safety**: TypeScript
- **State Management**: React hooks + server state

## 🛠️ Getting Started

### Prerequisites
- Node.js 18+
- npm, yarn, or pnpm
- Supabase account

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd quickstart_v1
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   # or
   pnpm install
   ```

3. **Set up Supabase**
   - Create a new project at [supabase.com](https://supabase.com)
   - Run the database setup scripts in `create_tables.sql` and `update_tables.sql`

4. **Configure environment variables**
   ```bash
   cp .env.example .env.local
   ```

   Update `.env.local` with your Supabase credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
   ```


## 🚀 Running the Application

### Development
```bash
npm run dev
# or
yarn dev
# or
pnpm dev
```

The application will be available at [http://localhost:3000](http://localhost:3000)

### Production Build
```bash
npm run build
npm start
# or
yarn build
yarn start
# or
pnpm build
pnpm start
```

## 🧪 Testing

This project uses [Vitest](https://vitest.dev/) for comprehensive testing.

### Test Scripts
```bash
# Run tests in watch mode (recommended for development)
npm test

# Run tests once
npm run test:run

# Run tests with UI
npm run test:ui

# Run tests with coverage
npm run test:coverage
```

### Test Structure
- **Unit Tests**: Component and utility function testing
- **Integration Tests**: API route and page functionality testing
- **E2E Tests**: Full user workflow testing (planned)

### Current Test Coverage
✅ **19 tests passing** across 3 test files:
- `components/auth-button.test.tsx` - Authentication component tests
- `app/protected/task-groups/page.test.tsx` - Task groups CRUD operations
- `app/protected/shared-groups/page.test.tsx` - Shared groups CRUD operations

### Test Architecture
- **Framework**: Vitest with jsdom environment
- **Testing Library**: @testing-library/react for component testing
- **Mocking**: Comprehensive mocks for Supabase, MUI, and browser APIs
- **Coverage**: Test coverage reporting with detailed metrics

## 📁 Project Structure Details

### API Routes
- `POST /api/task-groups` - Create task group
- `GET /api/task-groups` - List user's task groups
- `PUT /api/task-groups/[id]` - Update task group
- `DELETE /api/task-groups/[id]` - Delete task group
- `POST /api/tasks` - Create task
- `GET /api/tasks?groupId=...` - List tasks in group
- `PUT /api/tasks/[id]` - Update task
- `DELETE /api/tasks/[id]` - Delete task
- `GET /api/shared-groups` - List shared groups
- `POST /api/share-group` - Share group with user

### Database Schema
- **task_groups**: Task group management
- **tasks**: Individual task items
- **shared_group_members**: Group sharing and permissions
- **profiles**: User profile information

### Component Architecture
- **Page Components**: Route-level components with data fetching
- **UI Components**: Reusable components from shadcn/ui and MUI
- **Layout Components**: Navigation and page structure
- **Form Components**: Task and group creation/editing forms

## 🔧 Development

### Code Quality
```bash
# Lint code
npm run lint

# Type checking
npx tsc --noEmit

# Format code (if prettier is configured)
npx prettier --write .
```

### Environment Setup
- **Development**: Hot reload, source maps, detailed error messages
- **Production**: Optimized builds, minification, tree shaking
- **Testing**: Isolated test environment with mocked dependencies

## 🚀 Deployment

### Vercel (Recommended)
1. Connect your GitHub repository to Vercel
2. Add environment variables in Vercel dashboard
3. Deploy automatically on push to main branch

### Other Platforms
The application can be deployed to any platform supporting Node.js:
- **Netlify**: Static deployment with serverless functions
- **Railway**: Full-stack deployment
- **Docker**: Containerized deployment

### Screenshots

**Group invite**

![alt text](assets/group_invite.png)

**Homepage**
![alt text](assets/homepage.png)

**Shared Groups**
![alt text](assets/shared_group1.png)
![alt text](assets/shared_group1.png)

**Task Groups**
![alt text](assets/task_group.png)

**Theme Options**
![alt text](assets/theme.png)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

- **Documentation**: Check the TESTING.md for detailed testing information
- **Issues**: Report bugs on GitHub Issues
- **Discussions**: Join community discussions for questions

## 🔄 Recent Updates

- ✅ Comprehensive CRUD testing for task and shared groups
- ✅ Real-time collaboration features
- ✅ Material-UI integration with theme support
- ✅ Progressive Web App capabilities
- ✅ Enhanced accessibility features

## Clone and run locally

1. You'll first need a Supabase project which can be made [via the Supabase dashboard](https://database.new)

2. Create a Next.js app using the Supabase Starter template npx command

   ```bash
   npx create-next-app --example with-supabase with-supabase-app
   ```

   ```bash
   yarn create next-app --example with-supabase with-supabase-app
   ```

   ```bash
   pnpm create next-app --example with-supabase with-supabase-app
   ```

3. Use `cd` to change into the app's directory

   ```bash
   cd with-supabase-app
   ```

4. Rename `.env.example` to `.env.local` and update the following:

  ```env
  NEXT_PUBLIC_SUPABASE_URL=[INSERT SUPABASE PROJECT URL]
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=[INSERT SUPABASE PROJECT API PUBLISHABLE OR ANON KEY]
  ```
  > [!NOTE]
  > This example uses `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, which refers to Supabase's new **publishable** key format.
  > Both legacy **anon** keys and new **publishable** keys can be used with this variable name during the transition period. Supabase's dashboard may show `NEXT_PUBLIC_SUPABASE_ANON_KEY`; its value can be used in this example.
  > See the [full announcement](https://github.com/orgs/supabase/discussions/29260) for more information.

  Both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` can be found in [your Supabase project's API settings](https://supabase.com/dashboard/project/_?showConnect=true)

5. You can now run the Next.js local development server:

   ```bash
   npm run dev
   ```

   The starter kit should now be running on [localhost:3000](http://localhost:3000/).

6. This template comes with the default shadcn/ui style initialized. If you instead want other ui.shadcn styles, delete `components.json` and [re-install shadcn/ui](https://ui.shadcn.com/docs/installation/next)

> Check out [the docs for Local Development](https://supabase.com/docs/guides/getting-started/local-development) to also run Supabase locally.

## Feedback and issues

Please file feedback and issues over on the [Supabase GitHub org](https://github.com/supabase/supabase/issues/new/choose).

## More Supabase examples

- [Next.js Subscription Payments Starter](https://github.com/vercel/nextjs-subscription-payments)
- [Cookie-based Auth and the Next.js 13 App Router (free course)](https://youtube.com/playlist?list=PL5S4mPUpp4OtMhpnp93EFSo42iQ40XjbF)
- [Supabase Auth and the Next.js App Router](https://github.com/supabase/supabase/tree/master/examples/auth/nextjs)
