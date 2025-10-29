# Employee Service (MAP Pract-03)

A simple Spring Boot RESTful service for managing employee data, containerized using Docker.

---

## 🛠️ Prerequisites

- Java 21
- Maven 3+
- MySQL 5.7 or 8.x (or compatible)
- Docker (v20+ recommended)

---

## 📁 Project Structure
```
employee/
├── src/
├── pom.xml
├── Dockerfile
└── target/employee-0.0.1-SNAPSHOT.jar
```


---

## ⚙️ Configuration

### `application.properties`

```properties
spring.datasource.url=jdbc:mysql://127.0.0.1:3306/employee-schema
spring.datasource.username=root
spring.datasource.password=your_password
spring.datasource.driver-class-name=com.mysql.cj.jdbc.Driver

spring.jpa.hibernate.ddl-auto=update
spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.MySQLDialect
```

# 🚀 Running the App

## 🧪 1. Build JAR

```shell
mvn clean package -DskipTests
```

## ▶️ 2. Run Locally (Without Docker)

```shell
java -jar target/employee-0.0.1-SNAPSHOT.jar
```

> App will start at: <br>
> http://localhost:8080

# 🐳 Docker Commands
## 🏗️ Build Docker Image
```shell
docker build -t map-pract-03-employee-service .
```
## ▶️ Run Container (With Host MySQL)
```shell
docker run -p 8080:8080  -e SPRING_DATASOURCE_URL=jdbc:mysql://host.docker.internal:3306/employee-schema -e SPRING_DATASOURCE_USERNAME=root -e SPRING_DATASOURCE_PASSWORD=root map-pract-03-employee-service
```
## Docker Compose

```shell
docker-compose up --build -d 
```