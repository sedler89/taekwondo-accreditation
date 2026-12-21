#!/bin/bash

echo "=== Taekwondo Accreditation System Setup ==="
echo ""

# Stop existing containers
cd /root
docker stop $(docker ps -aq) 2>/dev/null || true
docker rm $(docker ps -aq) 2>/dev/null || true

# Clone repository
echo "Cloning repository..."
git clone https://github.com/sedler89/taekwondo-accreditation.git /opt/taekwondo || {
    echo "Repository already exists, updating..."
    cd /opt/taekwondo && git pull
}
cd /opt/taekwondo

# Copy .env
cp .env.production .env

# Generate strong passwords
echo "Generating secure passwords..."
DB_PASS=$(openssl rand -base64 32 | tr -d '=+/')
SECRET=$(openssl rand -base64 64 | tr -d '=+/')

# Update .env file
sed -i "s/change_this_password_here/$DB_PASS/" .env
sed -i "s/change_this_secret_key_here_very_long_random_string/$SECRET/" .env

echo ""
echo "=== Setup Complete ==="
echo ""
echo "Database password: $DB_PASS"
echo "Secret key: $SECRET"
echo ""
echo "Now run: docker-compose -f docker-compose.production.yml up -d --build"
echo ""
echo "The application will be available at:"
echo "  http://217.12.40.209:8000"
echo "  https://217.12.40.209.sslip.io"
echo ""
echo "View logs: docker-compose -f docker-compose.production.yml logs -f"
