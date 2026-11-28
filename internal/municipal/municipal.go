// Package municipal exposes the separate municipal-year K-Means model from PC3.
// It must not be confused with the PC4 massive budget-line K-Means engine.
package municipal

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
)

type FeatureParams struct {
	P01    float64 `json:"p01"`
	P99    float64 `json:"p99"`
	Center float64 `json:"center_median"`
	Scale  float64 `json:"scale"`
}

type Cluster struct {
	ID          int    `json:"id"`
	Name        string `json:"name"`
	Count       int    `json:"count"`
	Description string `json:"description"`
}

type Model struct {
	K           int                      `json:"k"`
	Seed        int64                    `json:"seed"`
	Rows        int                      `json:"rows"`
	Iterations  int                      `json:"iterations"`
	Inertia     float64                  `json:"inertia"`
	Converged   bool                     `json:"converged"`
	Features    []string                 `json:"features"`
	Centroids   [][]float64              `json:"centroids"`
	Transformer map[string]FeatureParams `json:"transformer"`
	Clusters    []Cluster                `json:"clusters"`
	Source      string                   `json:"source"`
	Unit        string                   `json:"unit"`
	Warning     string                   `json:"warning"`
}

type Profile struct {
	Year          int     `json:"year"`
	Code          string  `json:"code"`
	Department    string  `json:"department"`
	Name          string  `json:"name"`
	Cluster       int     `json:"cluster"`
	Distance      float64 `json:"distance"`
	PIA           float64 `json:"pia"`
	PIM           float64 `json:"pim"`
	Devengado     float64 `json:"devengado"`
	ExecutionRate float64 `json:"execution_rate"`
	ProjectShare  float64 `json:"project_share"`
	Q4Share       float64 `json:"q4_share"`
	MonthlyCV     float64 `json:"monthly_cv"`
	Modification  float64 `json:"modification"`
}

type dataset struct {
	Model    Model     `json:"model"`
	Profiles []Profile `json:"profiles"`
}

type Service struct {
	model       Model
	profiles    []Profile
	departments []string
}

// Load parses an audited export and validates the model's dimensionality,
// membership and original profile counts before publishing it to HTTP.
func Load(path string) (*Service, error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	var source dataset
	if err := json.Unmarshal(b, &source); err != nil {
		return nil, fmt.Errorf("municipal JSON: %w", err)
	}
	m := source.Model
	if m.K < 2 || m.Rows != len(source.Profiles) || len(m.Features) != 6 || len(m.Centroids) != m.K || len(m.Clusters) != m.K {
		return nil, errors.New("metadatos municipales inconsistentes")
	}
	for _, centroid := range m.Centroids {
		if len(centroid) != 6 {
			return nil, errors.New("centroide municipal mal dimensionado")
		}
		for _, v := range centroid {
			if !finite(v) {
				return nil, errors.New("centroide no finito")
			}
		}
	}
	for _, f := range m.Features {
		p, ok := m.Transformer[f]
		if !ok || !finite(p.Scale) || p.Scale <= 0 || !finite(p.P01) || !finite(p.P99) || p.P01 > p.P99 {
			return nil, fmt.Errorf("transformación inválida: %s", f)
		}
	}
	sizes := make([]int, m.K)
	departments := map[string]bool{}
	for _, p := range source.Profiles {
		if p.Cluster < 0 || p.Cluster >= m.K || p.Year < 2024 || p.Year > 2025 || p.Name == "" || p.Code == "" || !finite(p.PIM) {
			return nil, errors.New("perfil municipal inválido")
		}
		sizes[p.Cluster]++
		departments[p.Department] = true
	}
	for _, c := range m.Clusters {
		if c.ID < 0 || c.ID >= m.K || sizes[c.ID] != c.Count {
			return nil, errors.New("conteos de clúster inconsistentes")
		}
	}
	names := make([]string, 0, len(departments))
	for d := range departments {
		names = append(names, d)
	}
	sort.Strings(names)
	return &Service{model: m, profiles: source.Profiles, departments: names}, nil
}

func finite(v float64) bool { return !math.IsNaN(v) && !math.IsInf(v, 0) }
func jsonResponse(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func errorResponse(w http.ResponseWriter, status int, message string) {
	jsonResponse(w, status, map[string]string{"error": message})
}

type YearSummary struct {
	Year          int     `json:"year"`
	Count         int     `json:"count"`
	PIM           float64 `json:"pim"`
	Devengado     float64 `json:"devengado"`
	ExecutionRate float64 `json:"execution_rate"`
}

func (s *Service) summary(w http.ResponseWriter, r *http.Request) {
	years := map[int]*YearSummary{2024: &YearSummary{Year: 2024}, 2025: &YearSummary{Year: 2025}}
	for _, p := range s.profiles {
		y := years[p.Year]
		y.Count++
		y.PIM += p.PIM
		y.Devengado += p.Devengado
	}
	for _, y := range years {
		if y.PIM > 0 {
			y.ExecutionRate = y.Devengado / y.PIM
		}
	}
	jsonResponse(w, 200, map[string]any{"model": map[string]any{"k": s.model.K, "seed": s.model.Seed, "rows": s.model.Rows, "iterations": s.model.Iterations, "inertia": s.model.Inertia, "source": s.model.Source, "unit": s.model.Unit, "warning": s.model.Warning}, "years": []*YearSummary{years[2024], years[2025]}, "clusters": s.model.Clusters, "departments": s.departments})
}

func (s *Service) list(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	year := 0
	cluster := -1
	limit := 25
	offset := 0
	var err error
	if v := q.Get("year"); v != "" {
		year, err = strconv.Atoi(v)
		if err != nil || (year != 2024 && year != 2025) {
			errorResponse(w, 400, "year debe ser 2024 o 2025")
			return
		}
	}
	if v := q.Get("cluster"); v != "" {
		cluster, err = strconv.Atoi(v)
		if err != nil || cluster < 0 || cluster >= s.model.K {
			errorResponse(w, 400, "cluster fuera de rango")
			return
		}
	}
	if v := q.Get("limit"); v != "" {
		limit, err = strconv.Atoi(v)
		if err != nil || limit < 1 || limit > 100 {
			errorResponse(w, 400, "limit debe estar entre 1 y 100")
			return
		}
	}
	if v := q.Get("offset"); v != "" {
		offset, err = strconv.Atoi(v)
		if err != nil || offset < 0 || offset > 10000 {
			errorResponse(w, 400, "offset fuera de rango")
			return
		}
	}
	dept := strings.ToUpper(strings.TrimSpace(q.Get("department")))
	name := strings.ToUpper(strings.TrimSpace(q.Get("q")))
	if len(name) > 100 || len(dept) > 100 {
		errorResponse(w, 400, "consulta demasiado larga")
		return
	}
	matches := make([]Profile, 0, 100)
	for _, p := range s.profiles {
		if year != 0 && p.Year != year {
			continue
		}
		if cluster >= 0 && p.Cluster != cluster {
			continue
		}
		if dept != "" && p.Department != dept {
			continue
		}
		if name != "" && !strings.Contains(strings.ToUpper(p.Name), name) && !strings.Contains(p.Code, name) {
			continue
		}
		matches = append(matches, p)
	}
	sort.Slice(matches, func(i, j int) bool {
		if matches[i].ExecutionRate == matches[j].ExecutionRate {
			return matches[i].Code < matches[j].Code
		}
		return matches[i].ExecutionRate < matches[j].ExecutionRate
	})
	total := len(matches)
	if offset > total {
		offset = total
	}
	end := offset + limit
	if end > total {
		end = total
	}
	jsonResponse(w, 200, map[string]any{"total": total, "offset": offset, "limit": limit, "profiles": matches[offset:end], "note": "Ordenado por tasa de ejecución ascendente; no constituye un ranking de irregularidades."})
}

type Scenario struct {
	PIA          *float64 `json:"pia"`
	PIM          *float64 `json:"pim"`
	Devengado    *float64 `json:"devengado"`
	ProjectShare *float64 `json:"project_share"`
	Q4Share      *float64 `json:"q4_share"`
	MonthlyCV    *float64 `json:"monthly_cv"`
}

func (s *Service) simulate(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 4096)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	var input Scenario
	if err := dec.Decode(&input); err != nil {
		errorResponse(w, 400, "JSON inválido: "+err.Error())
		return
	}
	var extra any
	if err := dec.Decode(&extra); err != io.EOF {
		errorResponse(w, 400, "se espera un solo objeto JSON")
		return
	}
	values := []*float64{input.PIA, input.PIM, input.Devengado, input.ProjectShare, input.Q4Share, input.MonthlyCV}
	for _, v := range values {
		if v == nil || !finite(*v) {
			errorResponse(w, 400, "faltan indicadores o contienen valores inválidos")
			return
		}
	}
	pia, pim, dev, share, q4, cv := *input.PIA, *input.PIM, *input.Devengado, *input.ProjectShare, *input.Q4Share, *input.MonthlyCV
	if pia < 0 || pim <= 0 || dev <= 0 || pia > 1e13 || pim > 1e13 || dev > 1e13 || share < -2 || share > 2 || q4 < -2 || q4 > 2 || cv < 0 || cv > 10 {
		errorResponse(w, 400, "montos deben ser no negativos (PIM y devengado > 0); participaciones entre -2 y 2 y CV entre 0 y 10")
		return
	}
	raw := map[string]float64{"tasa_ejecucion": dev / pim, "modificacion_log_pim_pia": math.Log1p(pim) - math.Log1p(pia), "participacion_devengado_proyectos": share, "concentracion_q4": q4, "cv_devengado_mensual": cv, "log1p_pim": math.Log1p(pim)}
	scaled := make([]float64, len(s.model.Features))
	for i, name := range s.model.Features {
		p := s.model.Transformer[name]
		v := math.Max(p.P01, math.Min(p.P99, raw[name]))
		scaled[i] = (v - p.Center) / p.Scale
	}
	distances := make([]float64, s.model.K)
	assigned := 0
	for c, center := range s.model.Centroids {
		dist := 0.0
		for i := range scaled {
			delta := scaled[i] - center[i]
			dist += delta * delta
		}
		distances[c] = math.Sqrt(dist)
		if distances[c] < distances[assigned] {
			assigned = c
		}
	}
	jsonResponse(w, 200, map[string]any{"cluster": s.model.Clusters[assigned], "distances": distances, "scaled_features": scaled, "raw_features": raw, "scenario": true, "warning": "Simulación descriptiva de K-Means municipal; no es un pronóstico ni prueba de corrupción. No modifica los registros originales."})
}

func (s *Service) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/v1/municipal/summary", s.summary)
	mux.HandleFunc("GET /api/v1/municipal/profiles", s.list)
	mux.HandleFunc("POST /api/v1/municipal/simulate", s.simulate)
}
