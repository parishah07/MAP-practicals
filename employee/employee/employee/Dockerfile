# Use Eclipse Temurin (OpenJDK) as base image
FROM eclipse-temurin:21-jdk-alpine

# Set application JAR file name
ARG JAR_FILE=target/employee-0.0.1-SNAPSHOT.jar

# Create app directory
WORKDIR /app

# Copy JAR file from build context into container
COPY ${JAR_FILE} app.jar

# Expose application port
EXPOSE 8080

# Run the application
ENTRYPOINT ["java", "-jar", "app.jar"]
