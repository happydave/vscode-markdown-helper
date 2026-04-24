.PHONY: install compile watch package clean test lint docker-build docker-shell

# Build Docker container for development
docker-build:
	docker build -f Dockerfile.dev -t md-helper-dev .

# Install dependencies via npm inside Docker
install: docker-build
	docker run --rm -v $(shell pwd):/workspace -w /workspace md-helper-dev sh -c "npm install"

# Compile TypeScript in Docker container
compile: docker-build
	docker run --rm -v $(shell pwd):/workspace -w /workspace md-helper-dev npx tsc -p .

# Watch mode for development (requires TTY)
watch: docker-build
	docker run --rm -it -v $(shell pwd):/workspace -w /workspace md-helper-dev npx tsc -watch -p .

# Run unit tests in Docker container
test: docker-build
	docker run --rm -v $(shell pwd):/workspace -w /workspace md-helper-dev npm test

# Build VSIX package in Docker container
package: docker-build
	docker run --rm -v $(shell pwd):/workspace -w /workspace md-helper-dev npx vsce package --no-dependencies

# Clean build artifacts (run on host)
clean:
	rm -rf node_modules dist out *.vsix .vscode-test

# Open interactive shell in Docker container
docker-shell: docker-build
	docker run --rm -it -v $(shell pwd):/workspace -w /workspace md-helper-dev sh
