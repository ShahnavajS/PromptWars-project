# Stage 1: Build the React/Vite application
FROM node:22-alpine AS build

# Set working directory
WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# Copy all project files and build
COPY . .
RUN npm run build

# Stage 2: Serve the application with Nginx
FROM nginx:alpine

# Copy the generated frontend build to the Nginx html folder
COPY --from=build /app/dist /usr/share/nginx/html

# Copy the Nginx configuration template (Cloud Run will inject the PORT environment variable)
COPY nginx.conf /etc/nginx/templates/default.conf.template

# Cloud Run defaults to port 8080 or injects a $PORT environment variable.
EXPOSE 8080

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
