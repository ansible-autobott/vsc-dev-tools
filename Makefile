SHELL := /bin/bash

# The editor that `install` and `run` use; CODE=code for VS Code.
CODE ?= codium

# Version of the package: the last release tag, or 0.0.0 before the first one.
# The release workflow derives it from the pushed tag.
VERSION ?= $(or $(patsubst v%,%,$(shell git describe --tags --abbrev=0 2>/dev/null)),0.0.0)
VSIX := dist/vsc-dev-tools-$(VERSION).vsix

default: help

#==========================================================================================
##@ Development
#==========================================================================================
test: ## run the tests (needs only node)
	@node --test

run: ## try the extension from the sources, in a separate editor window with an empty profile
	@$(CODE) --user-data-dir "$(CURDIR)/.dev-profile/data" --extensions-dir "$(CURDIR)/.dev-profile/extensions" \
		--extensionDevelopmentPath="$(CURDIR)"

#==========================================================================================
##@ Building
#==========================================================================================
node_modules: package.json package-lock.json
	@npm ci
	@touch node_modules

build: node_modules test ## build the .vsix package into dist/ (override the version with VERSION=x.y.z)
	@mkdir -p dist
	@npx vsce package $(VERSION) --no-git-tag-version --no-update-package-json --out $(VSIX)

install: build ## build the package and install it in your editor (CODE=code for VS Code)
	@$(CODE) --install-extension $(VSIX) --force

clean: ## remove the packages, the dependencies and the profile of `make run`
	@rm -rf dist node_modules .dev-profile

#==========================================================================================
##@ Release
#==========================================================================================
tag: check-git-clean check-branch ## create and push a git tag to trigger the release workflow (usage: make tag version="v1.2.3")
	@[[ "$(version)" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$$ ]] || ( echo ">> usage: make tag version=\"v1.2.3\""; exit 1 )
	@git tag -a $(version) -m "Release version: $(version)"
	@git push origin $(version)

check-branch:
	@current_branch=$$(git symbolic-ref --short HEAD) && \
	if [ "$$current_branch" != "main" ]; then \
		echo "Error: You are on branch '$$current_branch'. Please switch to 'main'."; \
		exit 1; \
	fi

check-git-clean:
	@[ -z "$$(git status --porcelain)" ] || ( echo "Error: git working tree is not clean, commit or stash first."; exit 1 )

#==========================================================================================
##@ Help
#==========================================================================================
help: ## Show this help
	@awk 'BEGIN {FS = ":.*##"; printf "\nUsage:\n  make \033[36m<target>\033[0m\n"} /^[a-zA-Z_0-9-]+:.*?##/ { printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2 } /^##@/ { printf "\n\033[1m%s\033[0m\n", substr($$0, 5) } ' $(MAKEFILE_LIST)

.PHONY: default test run build install clean tag check-branch check-git-clean help
