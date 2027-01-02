package library

import (
	"os"
	"path/filepath"
	"testing"

	"chess/internal/model"
)

func TestAssessments(t *testing.T) {
	dir := t.TempDir()
	open := func() *Service {
		s, err := NewService(dir, nil)
		if err != nil {
			t.Fatal(err)
		}
		return s
	}
	s := open()
	if got := s.ListAssessments(); got == nil || len(got) != 0 {
		t.Fatalf("a new folder has an empty list, got %v", got)
	}
	var ids []string
	for i := range 3 {
		a, err := s.AddAssessment(model.Assessment{Won: i, Aspects: []model.SkillRating{{Aspect: "overall"}}})
		if err != nil || !validID(a.ID) || a.MadeAt == "" {
			t.Fatalf("%+v, %v", a, err)
		}
		ids = append(ids, a.ID)
	}
	if err := s.DeleteAssessment(ids[1]); err != nil {
		t.Fatal(err)
	}
	if err := s.DeleteAssessment(ids[1]); err == nil {
		t.Error("deleted twice")
	}
	got := open().ListAssessments()
	if len(got) != 2 || got[0].ID != ids[2] || got[1].ID != ids[0] {
		t.Fatalf("after a restart, newest first: %+v", got)
	}
	if got[0].GameIDs == nil || got[0].Weakest == nil || got[0].Aspects[0].Examples == nil {
		t.Error("nil lists reach the frontend as null")
	}
}

func TestDamagedAssessmentsAreSetAside(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "assessments.json")
	if err := os.WriteFile(path, []byte("[{"), 0o644); err != nil {
		t.Fatal(err)
	}
	s, err := NewService(dir, nil)
	if err != nil || len(s.ListAssessments()) != 0 {
		t.Fatal(err)
	}
	if _, err := s.AddAssessment(model.Assessment{}); err != nil {
		t.Fatal(err)
	}
	if kept, _ := filepath.Glob(path + ".corrupt-*"); len(kept) != 1 {
		t.Error("the damaged file was not kept")
	}
}
