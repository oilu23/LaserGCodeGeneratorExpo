import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  SafeAreaView,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import DxfParser from 'dxf-parser';

// Sample DXF content for testing
const sampleDxfContent = `0
SECTION
2
ENTITIES
0
LINE
10
10.0
20
10.0
11
50.0
21
10.0
0
LINE
10
50.0
20
10.0
11
50.0
21
50.0
0
LINE
10
50.0
20
50.0
11
10.0
21
50.0
0
LINE
10
10.0
20
50.0
11
10.0
21
10.0
0
CIRCLE
10
30.0
20
30.0
40
10.0
0
ENDSEC
0
EOF`;

// DXF to G-code converter
class DxfToGcode {
  constructor(options = {}) {
    this.feedRate = options.feedRate || 1000;
    this.laserPower = options.laserPower || 100;
    this.travelSpeed = options.travelSpeed || 3000;
  }

  parseDxf(dxfContent) {
    try {
      const parser = new DxfParser();
      const dxf = parser.parseSync(dxfContent);
      return dxf;
    } catch (error) {
      throw new Error(`Failed to parse DXF: ${error.message}`);
    }
  }

  generateGcode(dxfData) {
    let gcode = [];
    
    gcode.push('; G-code generated from DXF');
    gcode.push('G21 ; Set units to millimeters');
    gcode.push('G90 ; Absolute positioning');
    gcode.push('M3 S0 ; Laser off');
    gcode.push('G0 F' + this.travelSpeed + ' ; Set travel speed');
    gcode.push('');

    if (dxfData.entities) {
      this.processEntities(dxfData.entities, gcode);
    }

    gcode.push('');
    gcode.push('M5 ; Laser off');
    gcode.push('G0 X0 Y0 ; Return to origin');
    gcode.push('M30 ; Program end');

    return gcode.join('\n');
  }

  processEntities(entities, gcode) {
    entities.forEach(entity => {
      switch (entity.type) {
        case 'LINE':
          this.processLine(entity, gcode);
          break;
        case 'CIRCLE':
          this.processCircle(entity, gcode);
          break;
        default:
          console.log(`Unsupported entity type: ${entity.type}`);
      }
    });
  }

  processLine(line, gcode) {
    const startX = this.roundCoordinate(line.vertices[0].x);
    const startY = this.roundCoordinate(line.vertices[0].y);
    const endX = this.roundCoordinate(line.vertices[1].x);
    const endY = this.roundCoordinate(line.vertices[1].y);

    gcode.push(`G0 X${startX} Y${startY} ; Move to start`);
    gcode.push(`M3 S${this.laserPower} ; Laser on`);
    gcode.push(`G1 X${endX} Y${endY} F${this.feedRate} ; Cut line`);
    gcode.push('M3 S0 ; Laser off');
  }

  processCircle(circle, gcode) {
    const centerX = this.roundCoordinate(circle.center.x);
    const centerY = this.roundCoordinate(circle.center.y);
    const radius = this.roundCoordinate(circle.radius);
    
    const startX = centerX + radius;
    const startY = centerY;

    gcode.push(`G0 X${startX} Y${startY} ; Move to circle start`);
    gcode.push(`M3 S${this.laserPower} ; Laser on`);
    gcode.push(`G2 X${startX} Y${startY} I${-radius} J0 F${this.feedRate} ; Cut circle`);
    gcode.push('M3 S0 ; Laser off');
  }

  roundCoordinate(value) {
    return Math.round(value * 1000) / 1000;
  }
}

export default function App() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [laserSettings, setLaserSettings] = useState({
    feedRate: 1000,
    laserPower: 100,
    travelSpeed: 3000,
  });
  const [gcode, setGcode] = useState('');

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/*',
        copyToCacheDirectory: true,
      });

      if (result.assets && result.assets[0]) {
        const file = result.assets[0];
        if (!file.name.toLowerCase().endsWith('.dxf')) {
          Alert.alert('Invalid File', 'Please select a DXF file.');
          return;
        }

        // For web, we'll simulate file content
        setSelectedFile({
          name: file.name,
          content: sampleDxfContent, // In a real app, you'd read the actual file
        });
      }
    } catch (error) {
      Alert.alert('Error', `Failed to pick file: ${error.message}`);
    }
  };

  const loadSample = () => {
    setSelectedFile({
      name: 'sample_square_with_circle.dxf',
      content: sampleDxfContent,
    });
  };

  const generateGcode = () => {
    if (!selectedFile) {
      Alert.alert('No File', 'Please select a DXF file first.');
      return;
    }

    try {
      const dxfToGcode = new DxfToGcode(laserSettings);
      const dxfData = dxfToGcode.parseDxf(selectedFile.content);
      const generatedGcode = dxfToGcode.generateGcode(dxfData);
      
      setGcode(generatedGcode);
      Alert.alert('Success', 'G-code generated successfully!');
      
    } catch (error) {
      Alert.alert('Error', `Failed to generate G-code: ${error.message}`);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      
      <View style={styles.header}>
        <Text style={styles.title}>Laser G-code Generator</Text>
        <Text style={styles.subtitle}>Convert DXF to G-code</Text>
      </View>

      <ScrollView style={styles.content}>
        {/* File Selection */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.button} onPress={pickDocument}>
            <Text style={styles.buttonText}>
              {selectedFile ? 'Change DXF File' : 'Select DXF File'}
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={[styles.button, styles.sampleButton]} onPress={loadSample}>
            <Text style={styles.buttonText}>Load Sample DXF</Text>
          </TouchableOpacity>
          
          {selectedFile && (
            <View style={styles.fileInfo}>
              <Text style={styles.fileName}>{selectedFile.name}</Text>
            </View>
          )}
        </View>

        {/* Laser Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Laser Settings</Text>
          
          <View style={styles.settingRow}>
            <Text style={styles.label}>Feed Rate (mm/min)</Text>
            <TextInput
              style={styles.input}
              value={laserSettings.feedRate.toString()}
              onChangeText={(text) => setLaserSettings({
                ...laserSettings,
                feedRate: parseInt(text) || 1000
              })}
              keyboardType="numeric"
            />
          </View>

          <View style={styles.settingRow}>
            <Text style={styles.label}>Laser Power (%)</Text>
            <TextInput
              style={styles.input}
              value={laserSettings.laserPower.toString()}
              onChangeText={(text) => setLaserSettings({
                ...laserSettings,
                laserPower: parseInt(text) || 100
              })}
              keyboardType="numeric"
            />
          </View>

          <View style={styles.settingRow}>
            <Text style={styles.label}>Travel Speed (mm/min)</Text>
            <TextInput
              style={styles.input}
              value={laserSettings.travelSpeed.toString()}
              onChangeText={(text) => setLaserSettings({
                ...laserSettings,
                travelSpeed: parseInt(text) || 3000
              })}
              keyboardType="numeric"
            />
          </View>
        </View>

        {/* Generate Button */}
        <TouchableOpacity 
          style={[styles.generateButton, !selectedFile && styles.generateButtonDisabled]} 
          onPress={generateGcode}
          disabled={!selectedFile}
        >
          <Text style={styles.generateButtonText}>Generate G-code</Text>
        </TouchableOpacity>

        {/* G-code Preview */}
        {gcode && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>G-code Preview</Text>
            <ScrollView style={styles.codeContainer} nestedScrollEnabled>
              <Text style={styles.codeText}>{gcode}</Text>
            </ScrollView>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#2c3e50',
    padding: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: '#bdc3c7',
  },
  content: {
    flex: 1,
    padding: 15,
  },
  section: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 8,
    marginVertical: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginVertical: 5,
  },
  sampleButton: {
    backgroundColor: '#27ae60',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  generateButton: {
    backgroundColor: '#e74c3c',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginVertical: 10,
  },
  generateButtonDisabled: {
    backgroundColor: '#bdc3c7',
  },
  generateButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  fileInfo: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
  },
  fileName: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  label: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 4,
    padding: 8,
    width: 80,
    textAlign: 'center',
    backgroundColor: '#f9f9f9',
  },
  codeContainer: {
    backgroundColor: '#f5f5f5',
    padding: 10,
    borderRadius: 4,
    maxHeight: 300,
  },
  codeText: {
    fontFamily: 'Courier',
    fontSize: 10,
    color: '#333',
    lineHeight: 14,
  },
});
