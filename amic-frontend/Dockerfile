# Image officielle Node.js
FROM node:22-alpine

# Répertoire de travail
WORKDIR /app

# Copier les fichiers des dépendances
COPY package*.json ./

# Installer les dépendances
RUN npm install

# Copier le reste du projet
COPY . .

# Exposer le port Vite
EXPOSE 5173

# Lancer le serveur de développement
CMD ["npm", "run", "dev", "--", "--host"]