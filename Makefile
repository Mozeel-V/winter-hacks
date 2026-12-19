.PHONY: test build synth deploy seed smoke
export PYTHONPATH := backend
test:
	python -m pytest backend/tests -q
build:
	bash scripts/build_backend.sh
	cd frontend && npm run build
synth:
	cd infra && npm run synth
deploy:
	cd infra && npm run deploy
seed:
	python scripts/seed_demo.py --confirm-demo
smoke:
	python scripts/smoke.py
